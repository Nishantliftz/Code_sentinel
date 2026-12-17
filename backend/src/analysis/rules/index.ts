import { Architecture, Rule, Source } from "../../validators";
import { Parser, javascript } from "../parser";
import { buildGraph, cycleEdges } from "../dependency";
import { ApiError } from "../../utils/errors";
import { randomUUID } from "node:crypto";
export type Finding = {
  violationId: string;
  ruleId: string;
  title: string;
  description: string;
  severity: Rule["severity"];
  affectedFile: string;
  lineNumber: number;
  evidence: string;
  recommendation: string;
  aiExplanation?: string;
  rootCause?: string;
  riskAssessment?: string;
};
export function analyze(
  files: Source[],
  config: Architecture,
  rules: Rule[],
  parser: Parser = javascript,
) {
  const parsed = new Map(files.map((f) => [f.path, parser.parse(f)]));
  const { nodes, edges } = buildGraph(parsed, config);
  const violations: Finding[] = [];
  function report(
    rule: Pick<Rule, "name" | "ruleId" | "severity" | "description">,
    affectedFile: string,
    lineNumber: number,
    evidence: string,
    recommendation: string,
  ) {
    if (violations.length >= 5000)
      throw new ApiError(413, "RESULT_LIMIT", "Too many violations");
    violations.push({
      violationId: randomUUID(),
      ruleId: rule.ruleId,
      title: rule.name,
      description: rule.description,
      severity: rule.severity,
      affectedFile,
      lineNumber,
      evidence,
      recommendation,
    });
  }
  function matches(id: string, key: string) {
    const node = nodes.get(id)!;
    return key === "*" || node.layer === key || node.module === key;
  }
  const active = rules.filter((r) => r.enabled);
  const cycles = new Set(cycleEdges({ nodes, edges }));
  for (const edge of edges) {
    const { source, target, line } = edge;
    const pair = (p: { source: string; target: string }) =>
      matches(source, p.source) && matches(target, p.target);
    function reject(
      rule: Pick<Rule, "name" | "ruleId" | "severity" | "description">,
      suggestion = "Route this dependency through an allowed module or interface.",
    ) {
      edge.allowed = false;
      report(rule, source, line, source + " imports " + target, suggestion);
    }
    const allowed = config.allowedDependencies.filter((p) =>
      matches(source, p.source),
    );
    if (
      (allowed.length && !allowed.some(pair)) ||
      config.forbiddenDependencies.some(pair)
    )
      reject({
        ruleId: "ARCH",
        name: "Disallowed dependency",
        severity: "high",
        description: "Import violates project dependency policy.",
      });
    for (const c of config.constraints)
      if (pair(c))
        reject({ ...c, ruleId: "ARCH", name: "Architecture constraint" });
    for (const rule of active) {
      const c = rule.conditions;
      if (c.kind === "cycle" && cycles.has(edge))
        reject(rule, "Extract the shared contract to break the cycle.");
      if (
        c.kind === "deny" &&
        pair(c) &&
        (!c.exceptSource || !matches(source, c.exceptSource))
      )
        reject(
          rule,
          c.exceptSource
            ? "Move this access into " + c.exceptSource + "."
            : undefined,
        );
    }
  }
  for (const rule of active) {
    const c = rule.conditions;
    if (c.kind !== "duplicate") continue;
    const seen = new Map<string, string>();
    for (const [path, file] of parsed) {
      if (!matches(path, c.source)) continue;
      for (const f of file.functions) {
        if (f.tokens < c.minTokens) continue;
        const original = seen.get(f.hash);
        if (original)
          report(
            rule,
            path,
            f.line,
            f.name + " matches " + original,
            "Extract the repeated logic into a shared function.",
          );
        else seen.set(f.hash, path + ":" + f.line);
      }
    }
  }
  const symbols = Array.from(parsed, ([path, f]) => ({
    path,
    classes: f.classes,
    modules: f.modules,
    functions: f.functions.map(({ name, line }) => ({ name, line })),
  }));
  return {
    graph: { nodes: Array.from(nodes.values()), edges },
    symbols,
    violations,
  };
}
