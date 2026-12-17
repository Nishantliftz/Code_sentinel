import { z } from "zod";
const name = z.string().trim().min(1).max(120);
const password = z
  .string()
  .min(8)
  .refine((p) => Buffer.byteLength(p) <= 72);
export const login = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password,
});
export const register = login.extend({ name });
export const oid = z.string().regex(/^[a-f\d]{24}$/i);
export const architectureType = z.enum([
  "MVC",
  "Three-layer",
  "Clean",
  "Microservices",
  "Custom",
]);
export const project = z.strictObject({
  name,
  description: z.string().max(2000).default(""),
  repositoryUrl: z
    .string()
    .max(300)
    .pipe(
      z.url({ protocol: /^https?$/ }).refine((value) => {
        const url = new URL(value);
        return (
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          url.pathname !== "/"
        );
      }, "Expected a repository URL without credentials or query parameters"),
    )
    .or(z.literal(""))
    .default(""),
  programmingLanguage: name.default("TypeScript"),
  architectureType: architectureType.default("Three-layer"),
});
const severity = z.enum(["critical", "high", "medium", "low"]);
const identifier = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const selector = name;
export const pair = z.strictObject({ source: selector, target: selector });
export const architecture = z
  .strictObject({
    layers: z.array(name).max(60),
    modules: z
      .array(
        z.strictObject({
          name,
          layer: name,
          paths: z.array(name).min(1).max(30),
        }),
      )
      .max(100),
    allowedDependencies: z.array(pair).max(200).default([]),
    forbiddenDependencies: z.array(pair).max(200).default([]),
    constraints: z
      .array(pair.extend({ description: name, severity }))
      .max(100)
      .default([]),
  })
  .refine(
    (a) =>
      new Set(a.layers).size === a.layers.length &&
      new Set(a.modules.map((m) => m.name)).size === a.modules.length &&
      a.modules.every((m) => a.layers.includes(m.layer)),
    "Use distinct names and declared module layers",
  );
export const ruleId = identifier;
export const rule = z.strictObject({
  id: z.string().optional(),
  ruleId,
  name,
  description: z.string().min(1).max(500),
  severity,
  category: name,
  enabled: z.boolean().default(true),
  conditions: z.discriminatedUnion("kind", [
    pair.extend({
      kind: z.literal("deny"),
      exceptSource: identifier.optional(),
    }),
    z.strictObject({ kind: z.literal("manual") }),
    z.strictObject({ kind: z.literal("cycle") }),
    z.strictObject({
      kind: z.literal("duplicate"),
      minTokens: z.number().int().min(10).max(10000).default(30),
      source: selector.default("*"),
    }),
  ]),
});
export const snapshot = z.strictObject({
  files: z
    .array(
      z.strictObject({
        path: z.string().min(1).max(400),
        content: z.string().max(524288),
      }),
    )
    .min(1)
    .max(1500)
    .optional(),
});
export type Architecture = z.infer<typeof architecture> & {
  display?: {
    allowedDependencies: string[];
    forbiddenDependencies: string[];
    constraints: string[];
  };
};
export type Rule = z.infer<typeof rule>;
export type ProjectInput = z.infer<typeof project>;
export type Source = { path: string; content: string };
