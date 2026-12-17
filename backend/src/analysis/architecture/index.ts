import { Architecture, ProjectInput, Rule } from "../../validators";
const paths: Record<string, string[]> = {
  controller: ["controller", "controllers", "routes"],
  service: ["service", "services", "usecases"],
  repository: ["repository", "repositories"],
  database: [
    "db",
    "database",
    "mongoose",
    "mongodb",
    "pg",
    "mysql2",
    "@prisma/client",
  ],
  ui: ["components", "views", "ui"],
  model: ["models", "model"],
  domain: ["domain", "entities"],
  adapter: ["adapters", "infrastructure"],
  gateway: ["gateway"],
  shared: ["shared"],
};
export function layerModule(layer: string) {
  const canonical = Object.keys(paths).find(
    (key) =>
      key === layer.toLowerCase() || paths[key].includes(layer.toLowerCase()),
  );
  return {
    name: canonical ?? layer,
    layer,
    paths: canonical ? paths[canonical] : [layer],
  };
}
export function defaults(type: ProjectInput["architectureType"]): Architecture {
  const layers = {
    MVC: ["model", "ui", "controller", "repository", "database"],
    "Three-layer": ["ui", "controller", "service", "repository", "database"],
    Clean: [
      "domain",
      "service",
      "adapter",
      "controller",
      "repository",
      "database",
      "ui",
    ],
    Microservices: ["gateway", "shared", "database"],
    Custom: [],
  }[type];
  return {
    layers,
    modules: layers.map((layer) => ({
      name: layer,
      layer,
      paths: paths[layer],
    })),
    allowedDependencies: [],
    forbiddenDependencies:
      type === "Clean"
        ? [
            { source: "domain", target: "adapter" },
            { source: "domain", target: "controller" },
          ]
        : [],
    constraints: [],
  };
}
export function initialRules(): Rule[] {
  const deny = (
    ruleId: string,
    name: string,
    source: string,
    target: string,
    exceptSource?: string,
  ): Rule => ({
    ruleId,
    name,
    description: name,
    severity: ruleId === "CS003" ? "critical" : "high",
    category: "dependency",
    enabled: true,
    conditions: { kind: "deny", source, target, exceptSource },
  });
  return [
    deny(
      "CS001",
      "Controllers must not access repositories directly",
      "controller",
      "repository",
    ),
    deny(
      "CS002",
      "Services must not depend on controllers",
      "service",
      "controller",
    ),
    deny(
      "CS003",
      "Database access must go through repositories",
      "*",
      "database",
      "repository",
    ),
    {
      ruleId: "CS004",
      name: "Circular dependency",
      description: "Circular dependencies are forbidden",
      category: "graph",
      severity: "high",
      enabled: true,
      conditions: { kind: "cycle" },
    },
    deny(
      "CS005",
      "UI components must not access database modules",
      "ui",
      "database",
    ),
    {
      ruleId: "CS006",
      name: "Duplicated business logic",
      description: "Business logic should not be duplicated",
      severity: "medium",
      category: "maintainability",
      enabled: true,
      conditions: { kind: "duplicate", source: "*", minTokens: 30 },
    },
  ];
}
export function classify(path: string, a: Architecture) {
  const value = "/" + path.toLowerCase().replace(/\.[cm]?[jt]sx?$/, "") + "/";
  const module = a.modules.find((m) =>
    m.paths.some(
      (p) =>
        value.includes("/" + p.toLowerCase() + "/") ||
        value.endsWith("." + p.toLowerCase() + "/"),
    ),
  );
  return { module: module?.name, layer: module?.layer };
}
