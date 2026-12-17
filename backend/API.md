# Code Sentinel API

Base URL `http://localhost:5000/api`. Send JSON with `Content-Type: application/json`. Except for registration and login, include `Authorization: Bearer <token>`. Responses use `{"success":true,"data":...}` or `{"success":false,"error":{"code":"...","message":"..."}}`. IDs are strings. Timestamps use ISO 8601. A missing or foreign resource returns 404. Invalid input returns 400, invalid credentials 401, disallowed origins 403, conflicts 409, excessive bodies 413, missing analysis source 422 and busy workers 429.

## React and Vite example

Run once with a fresh email. For returning users replace register with login and omit name.

```ts
const base = 'http://localhost:5000/api'
let token = ''
async function api(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: JSON.stringify(body)
  })
  const result = await response.json()
  if (!result.success) throw new Error(result.error.message)
  return result.data
}
async function demo(name: string, email: string, password: string) {
  token = (await api('/auth/register', 'POST', {name,email,password})).token
  const project = await api('/projects', 'POST', { name: 'Store' })
  const job = await api('/projects/' + project.id + '/analyses', 'POST', {
    files: [
      { path:'controllers/orders.ts', content:"import '../repositories/orders'" },
      { path:'repositories/orders.ts', content:'export class Orders {}' }
    ]
  })
  const path = '/analyses/' + job.id
  for (let i = 0; i < 120; i++) {
    const status = await api(path)
    if (status.status === 'failed') throw new Error(status.error)
    if (status.status === 'completed') return api(path + '/violations')
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('Analysis is still pending')
}
```

## Routes

Success status is 200 unless indicated. Lists are arrays directly in data.

| Method and path | Body and result |
|---|---|
| POST /auth/register | name, email, password (8 characters minimum, 72 bytes maximum). Returns token and user (201) |
| POST /auth/login | email, password. Returns token and user |
| GET /auth/me | User with id, name, email |
| GET /projects | Owned projects, newest first |
| POST /projects | Project input below. Returns project (201) |
| GET /projects/:id | Project including ownerId, id, createdAt, updatedAt |
| PATCH /projects/:id | Any nonempty subset of project input. Returns updated project |
| DELETE /projects/:id | Returns deleted id |
| GET /projects/:id/architecture | Current configuration |
| PUT /projects/:id/architecture | Replace configuration and return it |
| GET /projects/:id/rules | All project rules including disabled rules |
| POST /projects/:id/rules | Rule input below. Returns rule with projectId (201) |
| PATCH /projects/:id/rules/:ruleId | Send the stable id or display ruleId in the URL and any subset of rule input, including just enabled |
| DELETE /projects/:id/rules/:ruleId | Returns removed rule |
| POST /projects/:id/analyses | Empty object to fetch repositoryUrl or files array as above. Returns id, projectId, status pending (202) |
| GET /projects/:id/analyses | History with status, counts, source, summary when available and timestamps |
| GET /analyses/:analysisId | Poll pending, running, completed or failed. Includes symbols on completion or error with code and message on failure |
| GET /analyses/:analysisId/violations | Findings with violationId, ruleId, title, description, severity, affectedFile, lineNumber, evidence, recommendation and analysisId |
| GET /projects/:id/dependencies | Latest completed graph or empty nodes and edges. Nodes have id, label, type and optional module and layer. Edges have source, target, allowed and line |
| GET /dashboard/stats | totalProjects, totalAnalyses, totalViolations, criticalViolations, architectureHealth, recentProjects, recentAnalyses, violationDistribution |

Dashboard activity includes up to five newest projects and analyses. Health is null until a scan completes. Severity counts use Critical, High, Medium and Low keys for observed severities.

Submit POST /projects/:id/analyses without a body to scan the saved public GitHub URL. The returned job, history and detail include id, createdAt, status, totalFiles, dependenciesCount, violationsCount and projectName. Progress is 0 on submission and 100 on completion. Failed jobs provide an error string and errorCode. The snapshot example above works without a remote repository.

Violations also expose id, file, line, title-case severity, aiExplanation, rootCause, riskAssessment, suggestedCorrection and recommendations. Unavailable AI text is empty. Deterministic corrections remain available without a provider.

## Project input

Only name is required. Defaults are empty description and repositoryUrl, TypeScript and Three-layer. A files snapshot overrides repositoryUrl for one run. Programming language is descriptive. File extensions select supported sources.

```json
{"name":"Store","description":"Order management","repositoryUrl":"https://github.com/owner/repo","language":"TypeScript","architectureType":"Three-layer"}
```

Architecture types are MVC, Three-layer, Clean architecture, Microservices and Custom. The API also accepts the older Clean and programmingLanguage inputs. Repository URLs may use HTTP or HTTPS with a repository path and no credentials, query or fragment. Only public GitHub projects support automatic downloads, always over HTTPS. Use snapshots for other hosts.

## Architecture replacement

The frontend reads and writes this shape.

```json
{
  "architectureType":"Three-layer",
  "layers":["Controllers","Services","Repositories"],
  "allowedDependencies":["Controllers → Services"],
  "forbiddenDependencies":["Controllers → Repositories"],
  "constraints":["Review service interfaces"]
}
```

Dependency selectors use the exact layer names separated by → or ->. Lines without a valid pair and free-text constraints are stored for manual review. The server preserves module mappings for unchanged layers and infers new mappings from common directory names or the layer name. Setting architectureType updates the project too.

The API also accepts this advanced input for explicit modules and executable constraints.

```json
{
  "layers":["controller","service","repository","database"],
  "modules":[
    {"name":"api","layer":"controller","paths":["src/http","controllers"]},
    {"name":"orders","layer":"service","paths":["services"]},
    {"name":"storage","layer":"repository","paths":["repositories"]},
    {"name":"driver","layer":"database","paths":["mongoose","db"]}
  ],
  "allowedDependencies":[{"source":"controller","target":"service"}],
  "forbiddenDependencies":[{"source":"service","target":"controller"}],
  "constraints":[{"source":"controller","target":"database","severity":"critical","description":"Keep storage details out of HTTP handlers"}]
}
```

Layers are required. Paths match case-insensitive slash-delimited segments or dotted file suffixes such as order.controller.ts. First match wins. Selectors match a layer or module name, or * for any node. An allow list restricts only matching sources and includes external targets. Explicit bans, constraints and enabled rules still apply. Architecture violations use reserved ruleId ARCH. Independent checks may report the same import. Lines are one-based.

## Rule input

```json
{"ruleId":"TEAM01","description":"Review service boundaries","severity":"High","enabled":true}
```

The frontend form creates a manual review rule. Editing a built-in rule preserves its executable conditions. Toggle with a PATCH body such as `{"enabled":false}`. Rules expose a stable id and editable display ruleId. PATCH and DELETE accept either in the URL. For automated checks include explicit conditions as in this example.

```json
{"ruleId":"TEAM01","name":"Keep API independent","description":"Use application services","severity":"high","category":"dependency","enabled":true,"conditions":{"kind":"deny","source":"api","target":"storage"}}
```

Rule IDs use 1–64 letters, digits, underscores or hyphens. Severity is Critical, High, Medium or Low. Lowercase inputs also work. Enabled defaults to true. Up to 100 rules per project. Automated conditions support three forms.

- `{"kind":"deny","source":"*","target":"database","exceptSource":"repository"}` blocks matching edges with an optional source exemption.
- `{"kind":"cycle"}` reports each edge within a cycle.
- `{"kind":"duplicate","source":"service","minTokens":30}` reports later copies of matching function bodies. Source defaults to * and threshold defaults to 30 (range 10–10000).

New projects receive CS001 controller to repository, CS002 service to controller, CS003 database access outside repositories, CS004 cycles, CS005 UI to database and CS006 duplicate logic. Adapt selectors or disable a rule when those names have different meanings in your architecture.
