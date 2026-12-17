import { ProjectData, Project, Analysis } from "./schema";
export function findProject(ownerId: string, id: string) {
  return Project.findOne({ _id: id, ownerId });
}
export type ProjectDoc = NonNullable<Awaited<ReturnType<typeof findProject>>>;
export function listProjects(ownerId: string) {
  return Project.find({ ownerId }).sort({ createdAt: -1 });
}
export function createProject(data: ProjectData) {
  return Project.create(data);
}
export function saveProject(p: ProjectDoc) {
  return p.save();
}
export async function deleteProject(p: ProjectDoc) {
  await p.deleteOne();
  await Analysis.deleteMany({ ownerId: p.ownerId, projectId: p.id });
}
