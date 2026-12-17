import { Router } from "express";
import { load, protect, respond } from "../controllers";
import { authenticate } from "../services/auth";
import * as projects from "../services/projects";
import * as jobs from "../services/analyses";
export const api = Router();
api.post(
  "/auth/register",
  respond((req) => authenticate(req.body, true), 201),
);
api.post(
  "/auth/login",
  respond((req) => authenticate(req.body, false)),
);
api.use(protect);
api.get(
  "/auth/me",
  respond((_, { user }) => user),
);
api.get(
  "/dashboard/stats",
  respond((_, { user }) => jobs.stats(user.id)),
);
api.get(
  "/analyses/:analysisId",
  respond((req, { user }) =>
    jobs.detail(user.id, String(req.params.analysisId)),
  ),
);
api.get(
  "/analyses/:analysisId/violations",
  respond((req, { user }) =>
    jobs.detail(user.id, String(req.params.analysisId), true),
  ),
);
api.get(
  "/projects",
  respond((_, { user }) => projects.list(user.id)),
);
api.post(
  "/projects",
  respond((req, { user }) => projects.create(user.id, req.body), 201),
);
const project = Router({ mergeParams: true });
api.use("/projects/:id", load, project);
project.get(
  "/",
  respond((_, { project }) => projects.present(project)),
);
project.patch(
  "/",
  respond((req, { project }) => projects.patch(project, req.body)),
);
project.delete(
  "/",
  respond((_, { project }) => projects.remove(project)),
);
project.get(
  "/architecture",
  respond((_, { project }) => projects.configuration(project)),
);
project.put(
  "/architecture",
  respond((req, { project }) => projects.configure(project, req.body)),
);
project.get(
  "/rules",
  respond((_, { project }) => projects.rules(project)),
);
project.post(
  "/rules",
  respond((req, { project }) => projects.addRule(project, req.body), 201),
);
project.patch(
  "/rules/:ruleId",
  respond((req, { project }) =>
    projects.editRule(project, String(req.params.ruleId), req.body),
  ),
);
project.delete(
  "/rules/:ruleId",
  respond((req, { project }) =>
    projects.editRule(project, String(req.params.ruleId), null, true),
  ),
);
project.post(
  "/analyses",
  respond((req, { project }) => jobs.start(project, req.body), 202),
);
project.get(
  "/analyses",
  respond((_, { project }) => jobs.history(project)),
);
project.get(
  "/dependencies",
  respond((_, { project }) => jobs.dependencies(project)),
);
