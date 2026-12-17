import axios from "axios";
import { pack } from "tar-stream";
import { createGzip } from "node:zlib";
import jwt from "jsonwebtoken";
import { explain } from "../src/ai";
import test from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { connect, disconnect } from "../src/repositories/connection";
import request from "supertest";
import { app } from "../src/app";
import { env } from "../src/config/env";

import { defaults, initialRules } from "../src/analysis/architecture";
import { analyze } from "../src/analysis/rules";
const files = [
  {
    path: "controllers/a.ts",
    content: "import '../repositories/b'; export class A {}",
  },
  {
    path: "repositories/b.ts",
    content: "require('../controllers/a'); require('mongoose')",
  },
  {
    path: "components/view.jsx",
    content: "import 'mongoose'; export const View=()=> <div/>",
  },
  { path: "services/user.js", content: "import '../controllers/a'" },
];
test("all default rules, layer overrides and duplicate token matching", () => {
  const body =
    "{ const y=x+10; if (y > 42) { return y * 10 + x; } return x + y + 1; }";
  const result = analyze(
    [
      ...files,
      {
        path: "lib.ts",
        content: "function a(x:number)" + body + " function b(x:number)" + body,
      },
    ],
    defaults("Three-layer"),
    initialRules(),
  );
  assert.deepEqual(
    new Set(result.violations.map((v) => v.ruleId)),
    new Set(initialRules().map((r) => r.ruleId)),
  );
  assert.equal(result.violations.filter((v) => v.ruleId === "CS003").length, 1);
  assert.equal(analyze(files, defaults("Custom"), []).violations.length, 0);
});
test("AI advice is optional and cannot change rule outcomes", async (t) => {
  const { violations } = analyze(
    files,
    defaults("Three-layer"),
    initialRules(),
  );
  const original = env.AI_API_KEY;
  t.after(() => {
    env.AI_API_KEY = original;
  });
  env.AI_API_KEY = "test-only";
  const response = {
    summary: "Review direct imports",
    advice: [
      {
        ruleId: "CS001",
        recommendation: "Use a service.",
        rootCause: "Direct import",
        riskAssessment: "Tight coupling",
        aiExplanation: "The controller bypasses the service.",
      },
    ],
  };
  const mock = t.mock.method(axios, "post", async () => ({
    data: { choices: [{ message: { content: JSON.stringify(response) } }] },
  }));
  const result = await explain(violations, files.length);
  assert.equal(result.explanationSource, "ai");
  assert.equal(
    violations.find((v) => v.ruleId === "CS001")?.rootCause,
    "Direct import",
  );
  assert.equal(
    violations.find((v) => v.ruleId === "CS001")?.recommendation,
    "Use a service.",
  );
  assert.ok(
    !JSON.stringify(mock.mock.calls[0].arguments[1]).includes(
      "controllers/a.ts",
    ),
  );
  mock.mock.mockImplementation(async () => {
    throw Error("unavailable");
  });
  assert.equal(
    (await explain(violations, files.length)).explanationSource,
    "deterministic",
  );
});

test("API contract and isolation", async (t) => {
  const { FRONTEND_URL, AI_API_KEY } = env;
  t.after(() => {
    Object.assign(env, { FRONTEND_URL, AI_API_KEY });
  });
  env.FRONTEND_URL = "http://localhost:5173";
  env.AI_API_KEY = "";
  const db = await MongoMemoryServer.create();
  t.after(async () => {
    await disconnect();
    await db.stop();
  });
  await connect(db.getUri());

  const api = request(app);
  const credentials = { email: "test@example.org", password: "long-password" };
  const signup = await api
    .post("/api/auth/register")
    .send({ ...credentials, name: "Test" })
    .expect(201);
  assert.equal(signup.body.data.user.passwordHash, undefined);
  await api
    .post("/api/auth/register")
    .send({ ...credentials, name: "Test" })
    .expect(409);
  await api
    .post("/api/auth/login")
    .send({ ...credentials, password: "bad-password" })
    .expect(401);
  const token = (
    await api.post("/api/auth/login").send(credentials).expect(200)
  ).body.data.token;
  const other = (
    await api
      .post("/api/auth/register")
      .send({ ...credentials, email: "other@example.org", name: "Other" })
  ).body.data.token;
  const call = async (
    method: "get" | "post" | "patch" | "put" | "delete",
    path: string,
    body?: any,
    status = 200,
    jwt = token,
  ) => {
    const res = await api[method]("/api" + path)
      .set("Authorization", "Bearer " + jwt)
      .send(body);
    assert.equal(res.status, status, JSON.stringify(res.body));
    assert.equal(res.body.success, status < 400);
    if (status >= 400) assert.ok(res.body.error.code && res.body.error.message);
    return res.body.data;
  };
  await api.get("/api/projects").expect(401);
  await api
    .get("/api/projects")
    .set("Origin", "https://example.org")
    .expect(403);
  await api
    .options("/api/projects")
    .set("Origin", "http://localhost:5173")
    .expect(204);
  assert.equal((await call("get", "/auth/me")).email, credentials.email);
  await call(
    "post",
    "/projects",
    { name: "P", repositoryUrl: "http://localhost" },
    400,
  );
  const empty = await call("get", "/dashboard/stats");
  assert.deepEqual(empty.recentProjects, []);
  assert.deepEqual(empty.recentAnalyses, []);
  assert.equal(empty.architectureHealth, null);
  const expired = jwt.sign({}, env.JWT_SECRET, {
    subject: signup.body.data.user.id,
    expiresIn: -1,
  });
  await call("get", "/auth/me", undefined, 401, expired);
  await api
    .options("/api/projects")
    .set("Origin", "http://127.0.0.1:5173")
    .expect("Access-Control-Allow-Origin", "http://127.0.0.1:5173")
    .expect(204);
  const input = {
    name: "P",
    language: "JavaScript",
    description: "",
    architectureType: "Clean architecture",
    repositoryUrl: "http://github.com/example/project",
  };
  const p = await call("post", "/projects", input, 201);
  assert.equal(p.language, input.language);
  assert.equal(p.architectureType, input.architectureType);
  assert.ok(Date.parse(p.createdAt));
  const path = "/projects/" + p.id;
  assert.equal((await call("get", "/projects")).length, 1);
  await call("get", path, undefined, 404, other);
  await call("patch", path, { ownerId: "other" }, 400);
  await call("patch", path, { name: "Changed" });
  assert.equal((await call("get", path)).name, "Changed");
  await call("patch", path, {
    ...input,
    language: "TypeScript",
    architectureType: "Three-layer",
  });
  assert.equal((await call("get", path)).language, "TypeScript");
  const arch = await call("get", path + "/architecture");
  arch.forbiddenDependencies = [{ source: "controller", target: "repository" }];
  await call("put", path + "/architecture", arch);
  const rules = path + "/rules";
  assert.equal((await call("get", rules)).length, 6);
  await call("post", rules, { ...initialRules()[0], ruleId: "TEST" }, 201);
  await call("patch", rules + "/CS001", { enabled: false });
  await call("delete", rules + "/CS005");
  const custom = {
    ruleId: "CUSTOM",
    description: "Review imports",
    severity: "Critical",
    enabled: true,
  };
  const added = await call("post", rules, custom, 201);
  assert.ok(added.id && added.id !== added.ruleId);
  const updated = await call("patch", rules + "/" + added.id, {
    ...custom,
    description: "Check service interfaces",
    severity: "Medium",
  });
  const off = await call("patch", rules + "/" + added.id, { enabled: false });
  assert.deepEqual(off, { ...updated, enabled: false });
  assert.equal(off.severity, "Medium");
  await call("patch", rules + "/" + added.id, { enabled: true });
  await call("delete", rules + "/" + added.id);
  const scans = path + "/analyses";
  async function scan(input: any) {
    const job = await call("post", scans, input, 202);
    assert.ok(Date.parse(job.createdAt));
    assert.equal(job.totalFiles, 0);
    assert.equal(job.dependenciesCount, 0);
    assert.equal(job.violationsCount, 0);
    for (let i = 0; i < 100; i++) {
      const data = await call("get", "/analyses/" + job.id);
      if (["completed", "failed"].includes(data.status)) return data;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw Error("Analysis timed out");
  }
  const result = await scan({
    files: [...files, { path: "node_modules/a.js", content: "invalid (" }],
  });
  assert.equal(result.status, "completed", JSON.stringify(result));
  assert.equal(result.symbols.length, 4);
  assert.equal(result.explanationSource, "deterministic");
  const findings = "/analyses/" + result.id + "/violations";
  await call("get", findings, undefined, 404, other);
  const violations = await call("get", findings);
  assert.ok(violations.some((v: any) => v.ruleId === "TEST"));
  assert.ok(violations.some((v: any) => v.ruleId === "ARCH"));
  assert.ok(
    !violations.some((v: any) => ["CS001", "CS005"].includes(v.ruleId)),
  );
  assert.ok(
    (await call("get", path + "/dependencies")).edges.some(
      (e: any) => !e.allowed,
    ),
  );
  assert.equal(
    (await scan({ files: [{ path: "bad.ts", content: "function (" }] })).status,
    "failed",
  );
  assert.equal((await call("get", scans)).length, 2);
  const stats = await call("get", "/dashboard/stats");
  assert.equal(stats.totalAnalyses, 2);
  assert.equal(stats.totalViolations, violations.length);
  assert.equal(stats.criticalViolations, 1);
  assert.equal(stats.violationDistribution.Critical, 1);
  assert.equal(stats.recentProjects[0].id, p.id);
  assert.equal(stats.recentAnalyses[0].status, "failed");
  assert.equal(typeof stats.recentAnalyses[0].error, "string");
  assert.equal(stats.recentAnalyses[1].projectName, "P");
  assert.equal(stats.recentAnalyses[1].violationsCount, violations.length);
  assert.equal(result.totalFiles, 4);
  assert.equal(result.dependenciesCount, 5);
  assert.equal(violations[0].id, violations[0].violationId);
  assert.equal(violations[0].line, 1);
  assert.equal(violations[0].file, violations[0].affectedFile);
  assert.ok(Array.isArray(violations[0].recommendations));
  for (const field of [
    "aiExplanation",
    "rootCause",
    "riskAssessment",
    "suggestedCorrection",
  ])
    assert.equal(typeof violations[0][field], "string");
  const config = {
    architectureType: "Clean architecture",
    layers: ["Controllers", "Services", "Repositories"],
    allowedDependencies: ["Controllers → Services"],
    forbiddenDependencies: ["Controllers → Repositories"],
    constraints: ["Only use public interfaces"],
  };
  await call("put", path + "/architecture", config);
  assert.deepEqual(await call("get", path + "/architecture"), config);
  assert.equal(
    (await call("get", path)).architectureType,
    config.architectureType,
  );
  t.mock.method(axios, "get", async (url: string) => {
    assert.equal(
      url,
      "https://codeload.github.com/example/project/tar.gz/HEAD",
    );
    const archive = pack();
    const data = archive.pipe(createGzip());
    for (const f of files)
      archive.entry({ name: "project/" + f.path }, f.content);
    archive.finalize();
    return { data };
  });
  const github = await scan(undefined);
  assert.equal(github.status, "completed", JSON.stringify(github));
  assert.equal(github.totalFiles, 4);
  assert.ok(
    (await call("get", "/analyses/" + github.id + "/violations")).some(
      (v: any) => v.ruleId === "ARCH" && v.file === "controllers/a.ts",
    ),
  );
  assert.equal(
    (await call("get", "/dashboard/stats", undefined, 200, other))
      .recentAnalyses.length,
    0,
  );
  await call("delete", path);
  await call("get", findings, undefined, 404);
  assert.equal((await call("get", "/dashboard/stats")).totalAnalyses, 0);
});
