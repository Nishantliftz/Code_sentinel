import type {
  Project,
  Architecture,
  Rule,
  Stats,
  Graph,
  Analysis,
} from "../types";

interface Entry {
  project: Project;
  architecture: Architecture | null;
  rules: Rule[];
}
const key = "sentinel.workspace";
function read(): Entry[] {
  return JSON.parse(sessionStorage.getItem(key) ?? "[]");
}
function find(items: Entry[], id: string) {
  const item = items.find((v) => v.project.id === id);
  if (!item) throw Error("This project is unavailable in this demo session.");
  return item;
}
function edit(id: string, change: (entry: Entry) => void) {
  const items = read();
  change(find(items, id));
  sessionStorage.setItem(key, JSON.stringify(items));
}
async function unavailable(): Promise<never> {
  throw Error("This action requires a backend account.");
}

// Loaded only for a development demo. No network or token access.
export const localWorkspace = {
  auth: unavailable,
  me: unavailable,
  start: unavailable,
  analysis: unavailable,
  violations: unavailable,
  async stats(): Promise<
    Partial<Stats> & Pick<Stats, "recentProjects" | "recentAnalyses">
  > {
    const projects = read().map((e) => e.project);
    return {
      totalProjects: projects.length,
      recentProjects: projects.slice(0, 4),
      recentAnalyses: [],
    };
  },
  async projects() {
    return read().map((e) => e.project);
  },
  async project(id: string) {
    return find(read(), id).project;
  },
  async saveProject(body: object, id?: string) {
    const fields = body as Omit<Project, "id" | "createdAt">;
    if (id)
      return edit(id, (e) => {
        Object.assign(e.project, fields);
        if (e.architecture)
          e.architecture.architectureType = fields.architectureType;
      });
    const items = read();
    items.unshift({
      project: {
        ...fields,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      },
      architecture: null,
      rules: [],
    });
    sessionStorage.setItem(key, JSON.stringify(items));
  },
  async deleteProject(id: string) {
    sessionStorage.setItem(
      key,
      JSON.stringify(read().filter((e) => e.project.id !== id)),
    );
  },
  async architecture(id: string) {
    return find(read(), id).architecture;
  },
  async saveArchitecture(id: string, data: Architecture) {
    edit(id, (e) => {
      e.architecture = data;
      e.project.architectureType = data.architectureType;
    });
  },
  async rules(id: string) {
    return find(read(), id).rules;
  },
  async rule(id: string, method: string, data?: Partial<Rule>, rid?: string) {
    edit(id, (e) => {
      if (method === "POST") {
        if (e.rules.some((r) => r.ruleId === data?.ruleId))
          throw Error("That rule ID is already in use.");
        e.rules.push({ ...data, id: crypto.randomUUID() } as Rule);
      } else if (method === "DELETE")
        e.rules = e.rules.filter((r) => r.id !== rid);
      else {
        const rule = e.rules.find((r) => r.id === rid);
        if (!rule) throw Error("Rule no longer exists.");
        Object.assign(rule, data);
      }
    });
  },
  async dependencies(): Promise<Graph> {
    return { nodes: [], edges: [] };
  },
  async analyses(): Promise<Analysis[]> {
    return [];
  },
};
