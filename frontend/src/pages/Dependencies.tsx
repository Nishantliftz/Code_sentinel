import { ReactFlow, Controls, Background, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useState } from "react";
import { Load, Empty } from "../components/ui";
import { useData } from "../hooks/useData";
import { api } from "../services/api";
import { useProject } from "./Projects";
import type { Graph } from "../types";
export default function Dependencies() {
  const { p } = useProject(),
    q = useData(p.id, () => api.dependencies(p.id)),
    [selected, set] = useState<Graph["nodes"][number]>();
  return (
    <Load q={q}>
      {(g) => {
        if (!g.nodes.length) return <Empty>No components identified</Empty>;
        const groups = [...new Set(g.nodes.map((n) => n.type))];
        return (
          <section className="card">
            <header>
              <h2>Dependency map</h2>
              <span className="text-emerald-400">━━ Permitted</span>
              <span className="text-rose-400">┄┄ Forbidden</span>
            </header>
            <div style={{ height: "55vh" }}>
              <ReactFlow
                colorMode="dark"
                fitView
                nodesDraggable={false}
                nodesConnectable={false}
                onNodeClick={(_, node) =>
                  set(g.nodes.find((n) => n.id === node.id))
                }
                nodes={g.nodes.map((n) => ({
                  id: n.id,
                  position: {
                    x:
                      g.nodes.filter((v) => v.type === n.type).indexOf(n) * 225,
                    y: groups.indexOf(n.type) * 165,
                  },
                  data: {
                    label: (
                      <>
                        <small>{n.type}</small>
                        <br />
                        {n.label}
                      </>
                    ),
                  },
                  style: {
                    borderColor: selected === n ? "#9e80ff" : "#595670",
                  },
                }))}
                edges={g.edges.map((e, i) => {
                  const color = e.allowed ? "#34d399" : "#fb7185";
                  return {
                    ...e,
                    id: String(i),
                    markerEnd: { type: MarkerType.ArrowClosed, color },
                    style: {
                      stroke: color,
                      strokeWidth: 2,
                      strokeDasharray: e.allowed ? "" : "6 4",
                    },
                  };
                })}
              >
                <Controls showInteractive={false} />
                <Background />
              </ReactFlow>
            </div>
            {selected ? (
              <div className="mt-5">
                <h2>
                  {selected.label} · {selected.type}
                </h2>
                <p>
                  {selected.file} {selected.description}
                </p>
                {g.edges
                  .filter((e) => [e.source, e.target].includes(selected.id))
                  .map((e, i) => (
                    <p key={i}>
                      {e.source} → {e.target} ·{" "}
                      {e.allowed ? "Permitted" : "Forbidden"}
                    </p>
                  ))}
              </div>
            ) : (
              <p>Select a component to inspect its dependencies.</p>
            )}
          </section>
        );
      }}
    </Load>
  );
}
