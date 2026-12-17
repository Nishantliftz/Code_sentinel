import { useState } from "react";
import {
  Load,
  Empty,
  Modal,
  Options,
  ErrorBox,
  Table,
  Badge,
} from "../components/ui";
import { useAction, useData } from "../hooks/useData";
import { api } from "../services/api";
import { architectures, severities } from "../utils";
import type { Architecture, Rule } from "../types";
import { useProject } from "./Projects";
const fields = {
  layers: "Architectural layers",
  allowedDependencies: "Allowed dependencies",
  forbiddenDependencies: "Forbidden dependencies",
  constraints: "Architectural constraints",
};
export function Config() {
  const { p } = useProject(),
    q = useData(p.id, () => api.architecture(p.id)),
    a = useAction(),
    [saved, set] = useState(false);
  return (
    <Load q={q}>
      {(data) => (
        <form
          className="card"
          onChange={() => set(false)}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const body = {
              architectureType: String(form.get("architectureType")),
            } as Architecture;
            for (const key of Object.keys(fields) as (keyof typeof fields)[])
              body[key] = [
                ...new Set(
                  String(form.get(key))
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                ),
              ];
            a.run(async () => {
              if (!body.layers.length) throw Error("Enter at least one layer.");
              if (
                body.allowedDependencies.some((d) =>
                  body.forbiddenDependencies.includes(d),
                )
              )
                throw Error(
                  "A dependency cannot be both allowed and forbidden.",
                );
              await api.saveArchitecture(p.id, body);
              set(true);
            });
          }}
        >
          <label>
            Architecture type
            <select
              name="architectureType"
              defaultValue={data?.architectureType || p.architectureType}
            >
              <Options values={architectures} />
            </select>
          </label>
          <p>Enter one item per line. Write dependencies as source → target.</p>
          <div className="grid md:grid-cols-2 gap-5">
            {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
              <label key={k}>
                {fields[k]}
                <textarea
                  rows={5}
                  name={k}
                  defaultValue={data?.[k]?.join("\n")}
                />
              </label>
            ))}
          </div>
          <ErrorBox message={a.error} />
          <button disabled={a.busy} className="primary justify-self-start">
            {saved ? "Architecture saved" : "Save architecture"}
          </button>
        </form>
      )}
    </Load>
  );
}
export function Rules() {
  const { p } = useProject(),
    q = useData(p.id, () => api.rules(p.id)),
    a = useAction(),
    [edit, set] = useState<Rule | null | undefined>();
  function save(method: string, data?: Partial<Rule>, r?: Rule) {
    a.run(async () => {
      await api.rule(p.id, method, data, r?.id || r?.ruleId);
      set(undefined);
      q.reload();
    });
  }
  return (
    <section className="card">
      <header>
        <h2>Architectural rules</h2>
        <button className="primary" onClick={() => set(null)}>
          Add rule
        </button>
      </header>
      {edit !== undefined ? (
        <Modal
          title={edit ? "Edit rule" : "Add rule"}
          close={() => set(undefined)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              save(
                edit ? "PATCH" : "POST",
                { ...data, enabled: edit?.enabled ?? true },
                edit || undefined,
              );
            }}
          >
            <label>
              Rule ID
              <input
                name="ruleId"
                defaultValue={edit?.ruleId}
                required
                pattern=".*\S.*"
                readOnly={!!edit}
              />
            </label>
            <label>
              Rule
              <input
                required
                name="description"
                pattern=".*\S.*"
                defaultValue={edit?.description}
              />
            </label>
            <label>
              Severity
              <select name="severity" defaultValue={edit?.severity}>
                <Options values={severities} />
              </select>
            </label>
            <ErrorBox message={a.error} />
            <button disabled={a.busy} className="primary">
              Save rule
            </button>
          </form>
        </Modal>
      ) : (
        <ErrorBox message={a.error} />
      )}
      <Load q={q}>
        {(items) =>
          items.length ? (
            <Table
              heads={["Rule ID", "Rule", "Severity", "Enabled", "Actions"]}
            >
              {items.map((r) => (
                <tr key={r.id || r.ruleId}>
                  <td>{r.ruleId}</td>
                  <td>{r.description}</td>
                  <td>
                    <Badge value={r.severity} />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={"Enable " + r.ruleId}
                      checked={r.enabled}
                      disabled={a.busy}
                      onChange={() => save("PATCH", { enabled: !r.enabled }, r)}
                    />
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button onClick={() => set(r)}>Edit</button>
                      <button
                        disabled={a.busy}
                        onClick={() =>
                          confirm("Delete " + r.ruleId + "?") &&
                          save("DELETE", undefined, r)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty>No rules configured</Empty>
          )
        }
      </Load>
    </section>
  );
}
