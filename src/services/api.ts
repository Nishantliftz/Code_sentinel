import axios from "axios";
import { localWorkspace } from "./localWorkspace";
export const allowDemo =
  import.meta.env.DEV && import.meta.env.VITE_DEMO !== "false";
export const demo =
  allowDemo && sessionStorage.getItem("sentinel.demo") === "active";
import type {
  User,
  Project,
  Architecture,
  Rule,
  Analysis,
  Violation,
  Graph,
  Stats,
} from "../types";
const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",
  timeout: 20000,
});
export const session = {
  get token() {
    return demo ? null : localStorage.getItem("sentinel.jwt");
  },
  clear() {
    if (demo) {
      sessionStorage.removeItem("sentinel.demo");
      sessionStorage.removeItem("sentinel.workspace");
      window.location.replace("/login");
      return;
    }
    localStorage.removeItem("sentinel.jwt");
    window.dispatchEvent(new Event("logout"));
  },
};
client.interceptors.request.use((config) => {
  if (session.token && !config.url?.match(/^\/auth\/(login|register)$/))
    config.headers.Authorization = "Bearer " + session.token;
  return config;
});
type Envelope<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string; code: string } };
async function request<T>(
  url: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  try {
    const res = await client.request<Envelope<T>>({ url, method, data });
    if (res.status === 204) return undefined as T;
    if (res.data?.success === true) return res.data.data;
    if (res.data?.error?.code === "TOKEN_EXPIRED") session.clear();
    throw Error(
      res.data?.error?.message || "Unexpected response from Code Sentinel.",
    );
  } catch (e) {
    if (!axios.isAxiosError(e)) throw e;
    if (
      e.response?.status === 401 &&
      e.config?.headers.Authorization === "Bearer " + session.token
    )
      session.clear();
    throw Error(
      e.response?.data?.error?.message ||
        (e.response
          ? "Request failed (" + e.response.status + ")"
          : "Cannot reach Code Sentinel. Check the API connection and try again."),
    );
  }
}
const enc = encodeURIComponent;
const project = (id: string) => "/projects/" + enc(id);
const analysis = (id: string) => "/analyses/" + enc(id);
const remote = {
  auth: (mode: string, body: object) =>
    request<{ token?: string; user?: User }>("/auth/" + mode, "POST", body),
  me: () => request<User>("/auth/me"),
  stats: () => request<Stats>("/dashboard/stats"),
  projects: () => request<Project[]>("/projects"),
  project: (id: string) => request<Project>(project(id)),
  saveProject: (body: object, id?: string) =>
    request(id ? project(id) : "/projects", id ? "PATCH" : "POST", body),
  deleteProject: (id: string) => request(project(id), "DELETE"),
  architecture: (id: string) =>
    request<Architecture>(project(id) + "/architecture"),
  saveArchitecture: (id: string, data: Architecture) =>
    request(project(id) + "/architecture", "PUT", data),
  rules: (id: string) => request<Rule[]>(project(id) + "/rules"),
  rule: (id: string, method: string, data?: Partial<Rule>, rid?: string) =>
    request(project(id) + "/rules" + (rid ? "/" + enc(rid) : ""), method, data),
  dependencies: (id: string) => request<Graph>(project(id) + "/dependencies"),
  analyses: (id: string) => request<Analysis[]>(project(id) + "/analyses"),
  start: (id: string) => request<Analysis>(project(id) + "/analyses", "POST"),
  analysis: (id: string) => request<Analysis>(analysis(id)),
  violations: (id: string) =>
    request<Violation[]>(analysis(id) + "/violations"),
};
export const api = import.meta.env.DEV && demo ? localWorkspace : remote;
