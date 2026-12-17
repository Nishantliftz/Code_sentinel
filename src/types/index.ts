export interface User {
  name: string;
  email: string;
}
export interface Entity {
  id: string;
}
export interface Project extends Entity {
  name: string;
  description: string;
  repositoryUrl: string;
  language: string;
  architectureType: string;
  createdAt: string;
}
export interface Architecture {
  architectureType: string;
  layers: string[];
  allowedDependencies: string[];
  forbiddenDependencies: string[];
  constraints: string[];
}
export interface Rule extends Entity {
  ruleId: string;
  description: string;
  severity: string;
  enabled: boolean;
}
export interface Analysis extends Entity {
  status: string;
  progress?: number;
  createdAt: string;
  totalFiles: number;
  dependenciesCount: number;
  violationsCount: number;
  projectName?: string;
  error?: string;
}
export interface Violation extends Entity {
  ruleId: string;
  description: string;
  file: string;
  line: number;
  severity: string;
  evidence: string;
  aiExplanation: string;
  suggestedCorrection: string;
  rootCause: string;
  riskAssessment: string;
  recommendations: string[];
}
export interface Graph {
  nodes: (Entity & {
    label: string;
    type: string;
    file?: string;
    description?: string;
  })[];
  edges: { source: string; target: string; allowed: boolean }[];
}
export interface Stats {
  totalProjects: number;
  totalAnalyses: number;
  totalViolations: number;
  criticalViolations: number;
  architectureHealth: number | null;
  recentProjects: Project[];
  recentAnalyses: Analysis[];
  violationDistribution: Record<string, number>;
}
