import { Types } from "mongoose";
import { Analysis, Project } from "../models";
import { owned, present } from "./projects";
import { label } from "./contract";
import { oid, snapshot, Source } from "../validators";
import { ApiError, missing } from "../utils/errors";
import { analyze } from "../analysis/rules";
import { sources } from "./repository";
import { explain } from "../ai";
type Doc = Awaited<ReturnType<typeof owned>>;
const counts = {
  totalFiles: { $size: { $ifNull: ["$symbols", []] } },
  dependenciesCount: { $size: { $ifNull: ["$graph.edges", []] } },
};
function reports(match: Record<string, unknown>, detail = false) {
  const query = Analysis.aggregate([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
  ]);
  if (detail) query.limit(1);
  return query.addFields(counts).project({
    graph: 0,
    violations: 0,
    ownerId: 0,
    __v: 0,
    ...(detail ? {} : { symbols: 0 }),
  });
}
function report(a: Record<string, any>, projectName?: string) {
  const { _id, error, ...fields } = a;
  return {
    ...fields,
    id: String(_id),
    projectName,
    progress:
      a.status === "completed" ? 100 : a.status === "pending" ? 0 : undefined,
    totalFiles: a.totalFiles ?? 0,
    dependenciesCount: a.dependenciesCount ?? 0,
    violationsCount: a.violationCount ?? 0,
    error: error?.message,
    errorCode: error?.code,
  };
}
let jobs = 0;
export async function start(p: Doc, body: unknown) {
  const { files } = snapshot.parse(body === undefined ? {} : body);
  if (!files && !p.repositoryUrl)
    throw new ApiError(
      422,
      "SOURCE_REQUIRED",
      "Supply files or a public GitHub URL",
    );
  if (jobs >= 3) throw new ApiError(429, "BUSY", "Retry shortly");
  jobs++;
  try {
    const a = await Analysis.create({
      projectId: p.id,
      ownerId: p.ownerId,
      status: "pending",
      source: files ? "snapshot" : "github",
    });
    if (!(await Project.exists({ _id: p.id, ownerId: p.ownerId }))) {
      await a.deleteOne();
      throw missing();
    }
    setImmediate(() =>
      run(a.id, p, files)
        .catch(() => console.error("Failed to persist job status"))
        .finally(() => jobs--),
    );
    const { ownerId, __v, ...data } = a.toObject();
    return report(data, p.name);
  } catch (e) {
    jobs--;
    throw e;
  }
}
async function run(id: string, p: Doc, files?: Source[]) {
  try {
    const job = await Analysis.findOneAndUpdate(
      { _id: id, status: "pending" },
      { status: "running" },
    );
    if (!job) return;
    const result = analyze(
      await sources(p.repositoryUrl, files),
      p.architecture,
      p.rules,
    );
    const { violations } = result;
    const advice = await explain(violations, result.symbols.length);
    const data = {
      ...result,
      ...advice,
      status: "completed",
      violationCount: violations.length,
      criticalCount: violations.filter((v) => v.severity === "critical").length,
    };
    if (Buffer.byteLength(JSON.stringify(data)) > 12000000)
      throw new ApiError(413, "RESULT_LIMIT", "Result exceeds storage limit");
    await Analysis.updateOne({ _id: id }, { $set: data });
  } catch (e) {
    const error =
      e instanceof ApiError
        ? { code: e.code, message: e.message }
        : { code: "ANALYSIS_FAILED", message: "Unable to analyze source" };
    await Analysis.updateOne({ _id: id }, { status: "failed", error });
  }
}
export async function history(p: Doc) {
  const items = await reports({ ownerId: p.ownerId, projectId: p.id });
  return items.map((a) => report(a, p.name));
}
export async function detail(ownerId: string, id: string, findings = false) {
  const match = {
    _id: new Types.ObjectId(oid.parse(id)),
    ownerId,
  };
  if (findings) {
    const a = await Analysis.findOne(match).select(
      "violations projectId explanationSource",
    );
    if (!a || !(await Project.exists({ _id: a.projectId, ownerId })))
      throw missing();
    return (a.violations ?? []).map((v) => ({
      ...v,
      analysisId: id,
      id: v.violationId,
      file: v.affectedFile,
      line: v.lineNumber,
      severity: label(v.severity),
      aiExplanation: v.aiExplanation ?? "",
      rootCause: v.rootCause ?? "",
      riskAssessment: v.riskAssessment ?? "",
      suggestedCorrection: v.recommendation,
      recommendations: v.recommendation ? [v.recommendation] : [],
    }));
  }
  const [a] = await reports(match, true);
  if (!a) throw missing();
  const p = await Project.findOne({ _id: a.projectId, ownerId }).select("name");
  if (!p) throw missing();
  return report(a, p.name);
}
export async function dependencies(p: Doc) {
  const a = await Analysis.findOne({
    ownerId: p.ownerId,
    projectId: p.id,
    status: "completed",
  })
    .sort({ createdAt: -1 })
    .select("graph");
  return a?.graph ?? { nodes: [], edges: [] };
}
export async function stats(ownerId: string) {
  const projects = await Project.find({ ownerId })
    .select("-rules -architecture")
    .sort({ createdAt: -1, _id: -1 });
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const ids = Array.from(names.keys());
  const match = { ownerId, projectId: { $in: ids } };
  const latest = await reports(match).limit(5);
  const distribution = await Analysis.aggregate([
    { $match: match },
    { $project: { "violations.severity": 1 } },
    { $unwind: "$violations" },
    { $group: { _id: "$violations.severity", count: { $sum: 1 } } },
  ]);
  const [row] = await Analysis.aggregate([
    { $match: { ownerId, projectId: { $in: ids } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        violations: { $sum: "$violationCount" },
        critical: { $sum: "$criticalCount" },
      },
    },
  ]);
  const totalViolations = row?.violations ?? 0,
    criticalViolations = row?.critical ?? 0;
  const penalty =
    (totalViolations * 5 + criticalViolations * 15) /
    Math.max(1, row?.completed ?? 0);
  return {
    totalProjects: ids.length,
    totalAnalyses: row?.total ?? 0,
    totalViolations,
    criticalViolations,
    architectureHealth: row?.completed
      ? Math.max(0, Math.round(100 - penalty))
      : null,
    recentProjects: projects.slice(0, 5).map(present),
    recentAnalyses: latest.map((a) => report(a, names.get(a.projectId))),
    violationDistribution: Object.fromEntries(
      distribution.map((d) => [label(d._id), d.count]),
    ),
  };
}
