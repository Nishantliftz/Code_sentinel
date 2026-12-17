import { Types } from "mongoose";
import { Analysis, Project } from "./schema";
import type { ProjectDoc as Doc } from "./projects";
import { missing } from "../utils/errors";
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

export async function enqueue(p: Doc, source: "snapshot" | "github") {
  const a = await Analysis.create({
    projectId: p.id,
    ownerId: p.ownerId,
    status: "pending",
    source,
  });
  if (!(await Project.exists({ _id: p.id, ownerId: p.ownerId }))) {
    await a.deleteOne();
    throw missing();
  }

  return a.toObject();
}
export async function claim(id: string) {
  return Analysis.findOneAndUpdate(
    { _id: id, status: "pending" },
    { status: "running" },
  );
}
export async function complete(id: string, data: Record<string, unknown>) {
  await Analysis.updateOne({ _id: id }, { $set: data });
}
export async function fail(
  id: string,
  error: { code: string; message: string },
) {
  await Analysis.updateOne({ _id: id }, { status: "failed", error });
}
export function listReports(p: Doc) {
  return reports({ ownerId: p.ownerId, projectId: p.id });
}
export async function findingsFor(ownerId: string, id: string) {
  const match = { ownerId, _id: new Types.ObjectId(id) };
  const a = await Analysis.findOne(match).select(
    "violations projectId explanationSource",
  );
  if (!a || !(await Project.exists({ _id: a.projectId, ownerId })))
    throw missing();

  return a.violations ?? [];
}
export async function reportFor(ownerId: string, id: string) {
  const match = { ownerId, _id: new Types.ObjectId(id) };
  const [a] = await reports(match, true);
  if (!a) throw missing();
  const p = await Project.findOne({ _id: a.projectId, ownerId }).select("name");
  if (!p) throw missing();

  return { a, name: p.name };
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

export async function totals(ownerId: string) {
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

  return { projects, names, latest, distribution, row };
}
