import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Load, Empty, Options, ErrorBox, Table, Badge } from "../components/ui";
import { useAction, useData } from "../hooks/useData";
import { api, demo } from "../services/api";
import { date, running, severities } from "../utils";
import type { Analysis, Violation } from "../types";
export function Workspace({ reports = false, ai = false }) {
  const { id } = useParams(),
    [params, change] = useSearchParams();
  const projects = useData(id ? "" : "all", api.projects);
  const content = (pid: string) => (
    <History key={pid} pid={pid} reports={reports} ai={ai} />
  );
  if (id) return content(id);
  return (
    <>
      <h1 className="mb-6">
        {ai
          ? "AI recommendations"
          : reports
            ? "Violation reports"
            : "Code analysis"}
      </h1>
      <Load q={projects}>
        {(items) => {
          const pid =
            items.find((p) => p.id === params.get("project"))?.id ||
            items[0]?.id;
          return pid ? (
            <>
              <label className="max-w-md mb-6">
                Project
                <select
                  value={pid}
                  onChange={(e) => change({ project: e.target.value })}
                >
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {content(pid)}
            </>
          ) : (
            <Empty>
              <Link to="/projects">Create a project to get started</Link>
            </Empty>
          );
        }}
      </Load>
    </>
  );
}
function History({
  pid,
  reports,
  ai,
}: {
  pid: string;
  reports: boolean;
  ai: boolean;
}) {
  const q = useData(pid, () => api.analyses(pid)),
    a = useAction();
  const [params, change] = useSearchParams(),
    [started, set] = useState<Analysis>();
  function select(id: string) {
    change({ project: pid, analysis: id });
  }
  return (
    <section className="card">
      <header>
        <h2>{reports ? "Analysis results" : "Analysis history"}</h2>
        {!reports && !demo && (
          <button
            className="primary"
            disabled={a.busy}
            onClick={() =>
              a.run(async () => {
                const job = await api.start(pid);
                set(job);
                select(job.id);
                q.reload();
              })
            }
          >
            {a.busy ? "Starting…" : "Start analysis"}
          </button>
        )}
      </header>
      <ErrorBox message={a.error} />
      <Load q={q}>
        {(list) => {
          const items =
            started && !list.some((v) => v.id === started.id)
              ? [started, ...list]
              : list;
          const current =
            items.find((v) => v.id === params.get("analysis")) || items[0];
          if (!current)
            if (demo)
              return (
                <Empty>
                  Connect the backend and sign in to run analyses and view
                  reports.
                </Empty>
              );
          if (!current)
            return (
              <Empty>
                No analyses yet.{" "}
                <Link to={"/analysis?project=" + encodeURIComponent(pid)}>
                  Open code analysis
                </Link>
              </Empty>
            );
          return (
            <>
              <label>
                Analysis
                <select
                  value={current.id}
                  onChange={(e) => select(e.target.value)}
                >
                  {items.map((v) => (
                    <option key={v.id} value={v.id}>
                      {date(v.createdAt)} · {v.id}
                    </option>
                  ))}
                </select>
              </label>
              <Job
                key={current.id}
                id={current.id}
                pid={pid}
                reports={reports}
                ai={ai}
              />
              {!reports && (
                <Table heads={["Analysis", "Started", "Violations", "Status"]}>
                  {items.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <button onClick={() => select(v.id)}>{v.id}</button>
                      </td>
                      <td>{date(v.createdAt)}</td>
                      <td>{v.violationsCount ?? "—"}</td>
                      <td>
                        <Status item={v} />
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </>
          );
        }}
      </Load>
    </section>
  );
}
function Status({ item }: { item: Analysis }) {
  const q = useData(
    running(item.status) ? item.id : "",
    () => api.analysis(item.id),
    (v) => running(v.status),
  );
  return <Badge value={q.data?.status || item.status} />;
}
function Job({
  id,
  pid,
  reports,
  ai,
}: {
  id: string;
  pid: string;
  reports: boolean;
  ai: boolean;
}) {
  const q = useData(
    id,
    () => api.analysis(id),
    (v) => running(v.status),
  );
  return (
    <Load q={q}>
      {(job) => (
        <div className="my-6 space-y-5">
          <header>
            <Badge value={job.status} />
            {running(job.status) && (
              <>
                <progress max={100} value={job.progress} />
                {job.progress != null && job.progress + "%"}
              </>
            )}
          </header>
          <ErrorBox message={job.error} />
          <div className="grid sm:grid-cols-3 gap-3">
            {Object.entries({
              "Files analyzed": job.totalFiles,
              Dependencies: job.dependenciesCount,
              Violations: job.violationsCount,
            }).map(([k, v]) => (
              <div className="metric" key={k}>
                <p>{k}</p>
                <h2>{v ?? "—"}</h2>
              </div>
            ))}
          </div>
          {!running(job.status) &&
            !/(failed|cancel)/i.test(job.status) &&
            (reports ? (
              <Report id={id} ai={ai} />
            ) : (
              <Link
                to={
                  "/violations?" +
                  new URLSearchParams({ project: pid, analysis: id })
                }
              >
                View violation report →
              </Link>
            ))}
        </div>
      )}
    </Load>
  );
}
function Report({ id, ai }: { id: string; ai: boolean }) {
  const q = useData(id, () => api.violations(id)),
    [severity, set] = useState(""),
    [rule, choose] = useState("");
  return (
    <Load q={q}>
      {(items) => {
        const rows = items.filter(
          (v) =>
            (!severity || severity === v.severity) &&
            (!rule || rule === v.ruleId),
        );
        return (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <label>
                Severity
                <select value={severity} onChange={(e) => set(e.target.value)}>
                  <option value="">All severities</option>
                  <Options
                    values={[
                      ...new Set([
                        ...severities,
                        ...items.map((v) => v.severity),
                      ]),
                    ]}
                  />
                </select>
              </label>
              <label>
                Rule
                <select value={rule} onChange={(e) => choose(e.target.value)}>
                  <option value="">All rules</option>
                  <Options values={[...new Set(items.map((v) => v.ruleId))]} />
                </select>
              </label>
            </div>
            {rows.length ? (
              rows.map((v) => <Finding key={v.id} v={v} ai={ai} />)
            ) : (
              <Empty>
                {items.length
                  ? "No matching violations"
                  : "No violations reported"}
              </Empty>
            )}
          </>
        );
      }}
    </Load>
  );
}
function Finding({ v, ai }: { v: Violation; ai: boolean }) {
  const fields = {
    "AI explanation": v.aiExplanation,
    "Root cause": v.rootCause,
    "Risk assessment": v.riskAssessment,
    "Suggested correction": v.suggestedCorrection,
    "Architecture improvements": v.recommendations,
  };
  return (
    <details open={ai}>
      <summary>
        <Badge value={v.severity} /> {v.ruleId} · {v.description}
      </summary>
      <p className="my-3">
        {v.id} · {v.file}:{v.line}
      </p>
      {v.evidence && <pre>{v.evidence}</pre>}
      {Object.entries(fields).map(([k, value]) =>
        value?.length ? (
          <div key={k} className="my-4">
            <strong>{k}</strong>
            <p className="whitespace-pre-wrap">
              {Array.isArray(value) ? value.join("\n") : value}
            </p>
          </div>
        ) : null,
      )}
      {!Object.values(fields).some((x) => x?.length) && (
        <p>AI guidance is unavailable for this finding.</p>
      )}
    </details>
  );
}
