import { posix } from "node:path";
import { extensions } from "../scanner";
import { Parsed } from "../parser";
import { Architecture } from "../../validators";
import { classify } from "../architecture";
import { ApiError } from "../../utils/errors";
export function buildGraph(files: Map<string, Parsed>, config: Architecture) {
  const nodes = new Map<
    string,
    { id: string; label: string; type: string; module?: string; layer?: string }
  >();
  const edges: {
    source: string;
    target: string;
    line: number;
    allowed: boolean;
  }[] = [];
  function add(id: string, label: string, type: string) {
    if (!nodes.has(id))
      nodes.set(id, { id, label, type, ...classify(label, config) });
  }
  for (const path of files.keys()) add(path, path, "file");
  for (const [source, file] of files) {
    for (const { specifier, line } of file.imports) {
      const local = specifier.startsWith(".");
      const path = local
        ? posix.join(posix.dirname(source), specifier)
        : specifier;
      const base = path.replace(/\.([cm]?)jsx?$/, ".$1ts");
      const resolved = local
        ? [
            path,
            base,
            base + "x",
            ...extensions.flatMap((ext) => [path + ext, path + "/index" + ext]),
          ].find((p) => files.has(p))
        : undefined;
      const target = resolved ?? (local ? "unresolved:" : "external:") + path;
      if (!resolved) add(target, path, local ? "unresolved" : "external");
      edges.push({ source, target, line, allowed: true });
      if (edges.length > 10000)
        throw new ApiError(413, "GRAPH_LIMIT", "Too many imports");
    }
  }
  return { nodes, edges };
}
// Tarjan's algorithm assigns one component to each mutually reachable group.
export function cycleEdges(graph: ReturnType<typeof buildGraph>) {
  const adjacency = new Map<string, string[]>();
  for (const { source, target } of graph.edges) {
    if (!adjacency.has(source)) adjacency.set(source, []);
    adjacency.get(source)!.push(target);
  }
  const order = new Map<string, number>(),
    low = new Map<string, number>(),
    component = new Map<string, string>();
  const stack: string[] = [];
  function visit(v: string) {
    order.set(v, order.size);
    low.set(v, order.get(v)!);
    stack.push(v);
    for (const w of adjacency.get(v) ?? []) {
      if (!order.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (!component.has(w))
        low.set(v, Math.min(low.get(v)!, order.get(w)!));
    }
    if (low.get(v) === order.get(v)) {
      let w: string;
      do {
        w = stack.pop()!;
        component.set(w, v);
      } while (w !== v);
    }
  }
  for (const v of graph.nodes.keys()) if (!order.has(v)) visit(v);
  return graph.edges.filter(
    (e) => component.get(e.source) === component.get(e.target),
  );
}
