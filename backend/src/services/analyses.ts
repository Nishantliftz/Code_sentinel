import * as store from "../repositories/analyses";
import { owned, present } from "./projects";
import { label } from "./contract";
import { oid, snapshot, Source } from "../validators";
import { ApiError, missing } from "../utils/errors";
import { analyze } from "../analysis/rules";
import { sources } from "./repository";
import { explain } from "../ai";
type Doc = Awaited<ReturnType<typeof owned>>;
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
    const a = await store.enqueue(p, files ? "snapshot" : "github");
    setImmediate(() =>
      run(String(a._id), p, files)
        .catch(() => console.error("Failed to persist job status"))
        .finally(() => jobs--),
    );
    const { ownerId, __v, ...data } = a;
    return report(data, p.name);
  } catch (e) {
    jobs--;
    throw e;
  }
}
async function run(id: string, p: Doc, files?: Source[]) {
  try {
    const job = await store.claim(id);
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
    await store.complete(id, data);
  } catch (e) {
    const error =
      e instanceof ApiError
        ? { code: e.code, message: e.message }
        : { code: "ANALYSIS_FAILED", message: "Unable to analyze source" };
    await store.fail(id, error);
  }
}
export async function history(p: Doc) {
  const items = await store.listReports(p);
  return items.map((a) => report(a, p.name));
}
export async function detail(ownerId: string, id: string, findings = false) {
  oid.parse(id);
  if (findings) {
    return (await store.findingsFor(ownerId, id)).map((v) => ({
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
  const { a, name } = await store.reportFor(ownerId, id);
  return report(a, name);
}
export const dependencies = store.dependencies;
export async function stats(ownerId: string) {
  const { projects, names, latest, distribution, row } =
    await store.totals(ownerId);
  const totalViolations = row?.violations ?? 0,
    criticalViolations = row?.critical ?? 0;
  const penalty =
    (totalViolations * 5 + criticalViolations * 15) /
    Math.max(1, row?.completed ?? 0);
  return {
    totalProjects: projects.length,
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
