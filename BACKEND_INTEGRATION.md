# Code Sentinel | Backend integration handoff

The React frontend already exists. This guide describes what it sends and expects from the existing Node.js and Express backend. You can use this file without access to the frontend. Backend compatibility still needs to be tested.

## Start here with ChatGPT Astra

Attach this file and share the existing backend source, including package.json, routes, controllers, models and a sanitized environment template. Exclude real environment files, credentials, database dumps and node_modules. Paste this prompt into the chat.

> Read BACKEND_INTEGRATION.md and inspect my existing backend folder. First list each API mismatch, the current behavior, the required behavior and the file involved. If you cannot see the source, ask me for the missing files. Preserve my database, existing business logic, authentication checks and working routes. Make the smallest compatible changes inside backend/. Prefer mapping fields in request handlers and response serializers to renaming database fields. Do not replace my project, reset data, invent analysis results or add a demo login to the server. Identify unfinished functionality explicitly. Include tests for all routes below, a sanitized .env.example, and exact commands for installation, database setup, migrations, startup and testing based on my actual scripts. Run what you can and distinguish passed tests from untested steps. If you cannot edit files, provide file-by-file patches. Leave GitHub publishing to us.

## 1. Put both folders in one GitHub repository

Use a shared repository with this layout if you are starting a new combined repo.

```text
Code-Sentinel/
  BACKEND_INTEGRATION.md
  frontend/
    package.json
    package-lock.json
    src/
    index.html
    vite.config.ts
    ...other frontend config files
  backend/
    package.json
    .env.example
    ...existing server files and dependency lockfile
```

- Agree on the layout before uploading. If the frontend is already at the repository root, leave it there and add backend/ alongside src/. Run frontend commands from the folder containing the Vite package.json.
- One teammate creates the shared repo and invites the other as a collaborator. The second teammate clones that repo, creates a branch and copies in the existing backend source. Avoid backend/backend/ and nested .git directories. Keep the original repository intact if it has its own history.
- Keep separate package files, lockfiles and environment settings. Commit source, migrations, lockfiles and sanitized templates. Add these rules to the shared root .gitignore before staging.

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
*.log
```

For a new clone with the frontend already committed, run the following from the shared repo root. Copy the server files and update .gitignore after creating the branch.

```sh
git switch -c integrate-backend
git status --short
git add .gitignore backend BACKEND_INTEGRATION.md
git diff --cached --stat
```

Check that the staged files include the backend source and exclude credentials, private keys, local databases and generated files. After testing, commit and push the branch.

```sh
git commit -m "Connect Code Sentinel backend to frontend API contract"
git push -u origin integrate-backend
```

Open a pull request and have the other teammate repeat the setup from a fresh clone before merging. Uploading to GitHub stores the code. Running the API and database requires a local server or hosting.

## 2. Run both apps locally

**Terminal A — backend.** Open backend/. Use the project's existing package manager. For npm with a committed package-lock.json, run `npm ci`. Run `npm run` to list scripts. Document the actual database setup and migration commands in backend/README.md. Fill in backend/.env from the sanitized template, start the database and run the server's development script. Use port 5000 for this setup. Keep database access, JWT signing material, repository credentials and AI provider keys on the server.

**Terminal B — frontend.** Use Node.js 22 and npm. In the frontend package directory create .env.local with these values.

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api
VITE_DEMO=false
```

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Restart Vite after changing environment variables. Sign out of any local demo session and use **Create account**. The local demo has no server record.

**CORS and routing.** Mount the API under /api exactly once. Enable JSON parsing and handle OPTIONS preflight before authentication. Allow the exact frontend origin, usually http://localhost:5173 or http://127.0.0.1:5173. Include GET, POST, PATCH, PUT, DELETE and the Authorization and Content-Type headers. Adjust for the actual port.

**Different computers.** Each browser resolves localhost to its own computer. Either run both folders locally on each machine or use a shared reachable HTTPS API URL ending in /api. For deployment set VITE_API_BASE_URL before building, allow the deployed frontend origin, and configure the frontend host to serve index.html on direct visits to client routes such as /projects. Keep API responses as JSON.

## 3. HTTP contract

All paths below are relative to /api. For example, login is POST http://localhost:5000/api/auth/login. The client uses Axios with a 20-second request timeout. Only registration and login are public. For protected calls the client sends `Authorization: Bearer <token>`. Check access to the requested project or analysis for the signed-in user.

Use a 2xx response with the result directly under data. An empty list looks like this.

```json
{"success":true,"data":[]}
```

Use an appropriate HTTP error status with a readable message. For example, an expired session returns HTTP 401.

```json
{"success":false,"error":{"code":"TOKEN_EXPIRED","message":"Please sign in again."}}
```

Return arrays directly under data, without an extra items, projects or results wrapper. For rows marked **Ack**, return the saved entity, a success envelope with null data, or HTTP 204. Use JSON booleans, numeric counts, string IDs and ISO 8601 timestamps. Map database _id to id in responses.

| Method | Path | Request body | Expected data |
|---|---|---|---|
| POST | /auth/register | name, email, password | {token, user} or Ack followed by automatic login |
| POST | /auth/login | email, password | {token, user} with a nonempty JWT in token |
| GET | /auth/me | — | User directly |
| GET | /dashboard/stats | — | Stats |
| GET | /projects | — | Project[] |
| POST | /projects | ProjectInput | Ack |
| GET | /projects/:id | — | Project |
| PATCH | /projects/:id | ProjectInput | Ack |
| DELETE | /projects/:id | — | Ack |
| GET | /projects/:id/architecture | — | Architecture or null if unconfigured |
| PUT | /projects/:id/architecture | Architecture | Ack |
| GET | /projects/:id/rules | — | Rule[] |
| POST | /projects/:id/rules | RuleInput | Ack |
| PATCH | /projects/:id/rules/:ruleId | RuleInput or just {enabled} | Ack |
| DELETE | /projects/:id/rules/:ruleId | — | Ack |
| POST | /projects/:id/analyses | No body | Analysis with id and status |
| GET | /projects/:id/analyses | — | Analysis[] newest first |
| GET | /analyses/:analysisId | — | Analysis |
| GET | /analyses/:analysisId/violations | — | Violation[] |
| GET | /projects/:id/dependencies | — | Graph |

## 4. Exact field names

These TypeScript shapes describe JSON payloads. The backend can keep its existing language and database schema.

```ts
type User = { name: string; email: string }
type ArchitectureType = "MVC" | "Three-layer" | "Clean architecture" | "Microservices" | "Custom"
type Severity = "Critical" | "High" | "Medium" | "Low"

type ProjectInput = {
  name: string
  description: string
  repositoryUrl: string
  language: string
  architectureType: ArchitectureType
}
type Project = ProjectInput & { id: string; createdAt: string }

type Architecture = {
  architectureType: ArchitectureType
  layers: string[]
  allowedDependencies: string[]
  forbiddenDependencies: string[]
  constraints: string[]
}

type RuleInput = {
  ruleId: string
  description: string
  severity: Severity
  enabled: boolean
}
type Rule = RuleInput & { id: string }

type Analysis = {
  id: string
  status: string
  progress?: number
  createdAt: string
  totalFiles: number
  dependenciesCount: number
  violationsCount: number
  projectName?: string
  error?: string
}

type Violation = {
  id: string
  ruleId: string
  description: string
  file: string
  line: number
  severity: Severity
  evidence: string
  aiExplanation: string
  rootCause: string
  riskAssessment: string
  suggestedCorrection: string
  recommendations: string[]
}

type Graph = {
  nodes: Array<{ id: string; label: string; type: string; file?: string; description?: string }>
  edges: Array<{ source: string; target: string; allowed: boolean }>
}

type Stats = {
  totalProjects: number
  totalAnalyses: number
  totalViolations: number
  criticalViolations: number
  architectureHealth: number | null
  recentProjects: Project[]
  recentAnalyses: Analysis[]
  violationDistribution: Record<string, number>
}
```

### Details that affect the UI

- **Login** uses email and password. Registration also sends name and the form requires at least eight password characters. The client reads data.token and then GET /auth/me to load data.name and data.email. A protected 401 clears the local session. Logout clears the browser token locally.
- **Projects** accept an HTTP or HTTPS repository URL and a possibly empty description. Keep architectureType consistent between the project and configuration. Each dependency entry is a string such as `Controllers → Services`. Each constraint occupies one line.
- **Rules** have a database id and a display ruleId such as CS001. In PATCH and DELETE URLs the client sends id when available, otherwise ruleId. A toggle sends only `{"enabled":false}` or `{"enabled":true}`. Preserve the remaining fields.
- **Analysis** should return a job promptly, for example HTTP 202 with an Analysis object. The UI polls every three seconds for queued, pending, starting, processing, running or in_progress. Use completed, failed or cancelled to stop polling. Set error on failure. Progress and health are on a 0–100 scale.
- **Reports** are filtered in the browser. Return all findings for the selected analysis. AI guidance comes from violation fields. Use empty strings and an empty recommendations array when unavailable. There is no separate AI route.
- **Graph** edges reference node IDs. The allowed flag is a boolean. An empty graph has nodes and edges set to empty arrays.
- **Stats** use real per-user totals. Group violationDistribution by severity with numeric counts. Use null for an unavailable health score and empty arrays for missing activity.

## 5. Both teammates should verify before merging

- [ ] Install from a clean clone using only committed files and documented local settings. Start both services and run `npm run build` in the frontend package.
- [ ] With demo disabled, register a test account, reach the dashboard, reload, sign out and sign back in. Check that an incorrect password displays the server message.
- [ ] Create and edit a temporary project. Save layers and dependency constraints. Reload and confirm the values persist.
- [ ] Add, edit, disable, enable and delete a rule. Confirm that toggling preserves its severity and description.
- [ ] Run an analysis on an authorized test repository. Confirm the job ID, progress, terminal status and history. Check the graph, severity filters, AI fields and dashboard against the API results.
- [ ] Verify an empty account shows empty lists. Confirm an expired session returns to login. Delete only the temporary test project.
- [ ] Run backend tests and list any unsupported features in the pull request. Record actual results and avoid including tokens or passwords in screenshots or logs.

If registration fails, check the browser Network panel for POST /api/auth/register, then /api/auth/login if needed, and finally GET /api/auth/me. A connection refusal points to the host or port, a failed OPTIONS request points to CORS, and a 404 suggests a route prefix mismatch. If login succeeds but the dashboard fails, check data.token, the direct User shape and GET /api/dashboard/stats in that order.
