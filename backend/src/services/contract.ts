import { z } from "zod";
import {
  Architecture,
  architecture,
  architectureType,
  pair,
  project,
  Rule,
  rule,
} from "../validators";
import { layerModule } from "../analysis/architecture";
import { createHash, randomUUID } from "node:crypto";
import { ApiError } from "../utils/errors";

export function label(value: string) {
  return value[0].toUpperCase() + value.slice(1);
}
export function typeLabel(value: string) {
  return value === "Clean" ? "Clean architecture" : value;
}
const typeInput = z.union([
  architectureType,
  z.literal("Clean architecture").transform(() => "Clean" as const),
]);
export function projectInput(body: unknown, previous = {}) {
  const { language, ...fields } = z
    .looseObject({
      language: z.string().optional(),
      architectureType: typeInput.optional(),
    })
    .parse(body);
  return project.parse({
    ...previous,
    ...fields,
    ...(language === undefined ? {} : { programmingLanguage: language }),
  });
}
const line = z.string().trim().min(1).max(500);
const dependency = line.or(pair);
const form = z.strictObject({
  architectureType: typeInput.optional(),
  layers: architecture.shape.layers,
  modules: architecture.shape.modules.optional(),
  allowedDependencies: z.array(dependency).max(200).default([]),
  forbiddenDependencies: z.array(dependency).max(200).default([]),
  constraints: z
    .array(line.or(architecture.shape.constraints.unwrap().element))
    .max(100)
    .default([]),
});
type Pair = z.infer<typeof pair>;
function display(value: string | Pair) {
  return typeof value === "string"
    ? value
    : value.source + " → " + value.target;
}
function compile(value: string | Pair) {
  if (typeof value !== "string") return [value];
  const parts = value.split(/→|->/);
  if (parts.length !== 2) return [];
  const parsed = pair.safeParse({ source: parts[0], target: parts[1] });
  return parsed.success ? [parsed.data] : [];
}
export function architectureOutput(a: Architecture, type: string) {
  return {
    architectureType: typeLabel(type),
    layers: a.layers,
    ...(a.display ?? {
      allowedDependencies: a.allowedDependencies.map(display),
      forbiddenDependencies: a.forbiddenDependencies.map(display),
      constraints: a.constraints.map((c) => c.description),
    }),
  };
}
export function architectureInput(body: unknown, previous: Architecture) {
  const data = form.parse(body);
  // Keep explicit path mappings when the simple form edits the same layer.
  const modules =
    data.modules ??
    data.layers.flatMap((layer) => {
      const existing = previous.modules.filter((m) => m.layer === layer);
      return existing.length ? existing : [layerModule(layer)];
    });
  const config = architecture.parse({
    layers: data.layers,
    modules,
    allowedDependencies: data.allowedDependencies.flatMap(compile),
    forbiddenDependencies: data.forbiddenDependencies.flatMap(compile),
    constraints: data.constraints.flatMap((c) =>
      typeof c === "string"
        ? previous.constraints.filter((old) => old.description === c)
        : [c],
    ),
  });
  return {
    type: data.architectureType,
    config: {
      ...config,
      display: {
        allowedDependencies: data.allowedDependencies.map(display),
        forbiddenDependencies: data.forbiddenDependencies.map(display),
        constraints: data.constraints.map((c) =>
          typeof c === "string" ? c : c.description,
        ),
      },
    },
  };
}
export function identity(projectId: string, r: Rule) {
  return (
    r.id ??
    createHash("sha256")
      .update(projectId + ":" + r.ruleId)
      .digest("hex")
      .slice(0, 24)
  );
}
export function ruleOutput(projectId: string, r: Rule) {
  return {
    ...r,
    id: identity(projectId, r),
    projectId,
    severity: label(r.severity),
  };
}
export function ruleInput(projectId: string, body: unknown, old?: Rule) {
  const fields = z.looseObject({ severity: z.string().optional() }).parse(body);
  if ("id" in fields || "projectId" in fields)
    throw new ApiError(
      400,
      "INVALID_RULE",
      "Server-managed fields cannot be changed",
    );
  return rule.parse({
    name: fields.ruleId,
    category: "custom",
    conditions: { kind: "manual" },
    ...old,
    ...fields,
    id: old ? identity(projectId, old) : randomUUID(),
    severity: fields.severity?.toLowerCase() ?? old?.severity,
  });
}
