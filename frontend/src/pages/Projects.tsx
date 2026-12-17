import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useParams,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import { Plus, FolderGit2 } from "lucide-react";
import { Load, Empty, Modal, Options, ErrorBox } from "../components/ui";
import { useAction, useData } from "../hooks/useData";
import { api } from "../services/api";
import { architectures, date } from "../utils";
import type { Project } from "../types";
export function useProject() {
  return useOutletContext<{ p: Project; reload: () => void }>();
}
function Editor({
  p,
  done,
  close,
}: {
  p?: Project;
  done: () => void;
  close: () => void;
}) {
  const a = useAction();
  return (
    <Modal title={p ? "Edit project" : "New project"} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          a.run(async () => {
            await api.saveProject(data, p?.id);
            done();
            close();
          });
        }}
      >
        <label>
          Project name
          <input name="name" defaultValue={p?.name} required pattern=".*\S.*" />
        </label>
        <label>
          Description
          <textarea name="description" defaultValue={p?.description} />
        </label>
        <label>
          Repository URL
          <input
            type="url"
            name="repositoryUrl"
            placeholder="https://…"
            defaultValue={p?.repositoryUrl}
            pattern="https?://.+"
            required
          />
        </label>
        <label>
          Programming language
          <input
            name="language"
            defaultValue={p?.language}
            required
            pattern=".*\S.*"
          />
        </label>
        <label>
          Architecture
          <select name="architectureType" defaultValue={p?.architectureType}>
            <Options values={architectures} />
          </select>
        </label>
        <ErrorBox message={a.error} />
        <button className="primary" disabled={a.busy}>
          Save project
        </button>
      </form>
    </Modal>
  );
}
export function Cards({ items }: { items: Project[] }) {
  return items?.length ? (
    <div className="grid lg:grid-cols-2 gap-4">
      {items.map((p) => (
        <Link
          className="card block hover:border-violet-500"
          key={p.id}
          to={"/projects/" + encodeURIComponent(p.id)}
        >
          <h2 className="flex items-center gap-3">
            <FolderGit2 className="text-violet-400" />
            {p.name}
          </h2>
          <p className="line-clamp-2 my-3">{p.description}</p>
          {p.language} · {p.architectureType}
        </Link>
      ))}
    </div>
  ) : (
    <Empty>No projects yet</Empty>
  );
}
export function Projects() {
  const [open, set] = useState(false),
    q = useData("projects", api.projects);
  return (
    <>
      <header>
        <h1>Projects</h1>
        <button className="primary" onClick={() => set(true)}>
          <Plus size={17} />
          New project
        </button>
      </header>
      {open && <Editor done={q.reload} close={() => set(false)} />}
      <Load q={q}>{(items) => <Cards items={items} />}</Load>
    </>
  );
}
export function Detail() {
  const { id = "" } = useParams(),
    q = useData(id, () => api.project(id));
  return (
    <Load q={q}>
      {(p) => (
        <div key={id}>
          <Link to="/projects">← Projects</Link>
          <h1 className="my-5">{p.name}</h1>
          <nav className="tabs">
            {[
              "Overview",
              "Architecture",
              "Rules",
              "Dependencies",
              "Analysis history",
              "Violations",
            ].map((v, i) => (
              <NavLink key={v} end to={i ? v.split(" ")[0].toLowerCase() : "."}>
                {v}
              </NavLink>
            ))}
          </nav>
          <Outlet context={{ p, reload: q.reload }} />
        </div>
      )}
    </Load>
  );
}
export function Overview() {
  const { p, reload } = useProject(),
    [edit, set] = useState(false),
    a = useAction(),
    nav = useNavigate();
  return (
    <section className="card">
      <header>
        <h2>Project overview</h2>
        <button onClick={() => set(true)}>Edit project</button>
      </header>
      {edit && <Editor p={p} done={reload} close={() => set(false)} />}
      <p>{p.description}</p>
      {Object.entries({
        "Repository URL": p.repositoryUrl,
        Language: p.language,
        Architecture: p.architectureType,
        Created: date(p.createdAt),
      }).map(([k, v]) => (
        <div key={k} className="my-5">
          <p>{k}</p>
          {v}
        </div>
      ))}
      <ErrorBox message={a.error} />
      <button
        className="text-rose-400"
        disabled={a.busy}
        onClick={() => {
          if (confirm("Delete " + p.name + " and its analysis history?"))
            a.run(async () => {
              await api.deleteProject(p.id);
              nav("/projects");
            });
        }}
      >
        Delete project
      </button>
    </section>
  );
}
