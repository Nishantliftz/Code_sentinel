import { model, Schema } from "mongoose";
import { Architecture, ProjectInput, Rule } from "../validators";
import type { analyze } from "../analysis/rules";
export const User = model(
  "User",
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      passwordHash: { type: String, required: true, select: false },
    },
    { timestamps: true },
  ),
);
export interface ProjectData extends ProjectInput {
  ownerId: string;
  architecture: Architecture;
  rules: Rule[];
}
const mixed = Schema.Types.Mixed;
export const Project = model(
  "Project",
  new Schema<ProjectData>(
    {
      ownerId: { type: String, required: true, index: true },
      name: { type: String, required: true },
      description: String,
      programmingLanguage: String,
      architectureType: String,
      repositoryUrl: String,
      architecture: { type: mixed, required: true },
      rules: [mixed],
    },
    { timestamps: true, optimisticConcurrency: true },
  ),
);
interface AnalysisData {
  ownerId: string;
  projectId: string;
  status: "pending" | "running" | "completed" | "failed";
  source: "snapshot" | "github";
  error?: { code: string; message: string };
  graph?: ReturnType<typeof analyze>["graph"];
  symbols?: ReturnType<typeof analyze>["symbols"];
  violations?: ReturnType<typeof analyze>["violations"];
  summary?: string;
  explanationSource?: "ai" | "deterministic";
  violationCount: number;
  criticalCount: number;
  createdAt: Date;
  updatedAt: Date;
}
const analysisSchema = new Schema<AnalysisData>(
  {
    ownerId: { type: String, required: true },
    projectId: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed"],
      required: true,
    },
    source: String,
    error: mixed,
    graph: mixed,
    symbols: mixed,
    violations: mixed,
    summary: String,
    explanationSource: String,
    violationCount: { type: Number, default: 0 },
    criticalCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
analysisSchema.index({ ownerId: 1, projectId: 1, createdAt: -1 });
export const Analysis = model("Analysis", analysisSchema);
