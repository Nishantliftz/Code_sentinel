# Code Sentinel

![Code Sentinel — Architecture checks for JavaScript and TypeScript](docs/banner.svg)

[Quick start](#quick-start) · [Built-in rules](#built-in-rules) · [API reference](backend/API.md) · [Configuration](backend/README.md) · [Contributing](CONTRIBUTING.md)

Code Sentinel maps the imports in a JavaScript or TypeScript project and checks them against your architecture. Select a dependency in the graph, review the file and line behind a finding, and compare results across scans.

For example, if a controller imports a repository directly, **CS001** flags the import. You can inspect the edge in the dependency map and decide whether the controller should call a service instead.

## Quick start

Use **Node.js 22.19+** and npm. For development, the API can start a local MongoDB instance if the default database is unavailable. The first run may download MongoDB.

```sh
git clone https://github.com/Nishantliftz/Code_sentinel.git
cd Code_sentinel
npm run setup
```

The setup command installs the locked dependencies in `frontend/` and `backend/`. Run these commands in **two terminals**, both starting in the repository root.

| Terminal | Command | Default address |
| --- | --- | --- |
| 1 · API | `npm run dev:api` | http://localhost:5000/api |
| 2 · Web | `npm run dev` | http://localhost:5173 |

Open [Code Sentinel](http://localhost:5173), choose **Create account**, and sign in with your email if prompted. A new account starts with no projects.

> **Frontend preview** — Choose **Continue with demo account** to explore the interface without the API. Demo projects stay in the current browser tab until sign-out or tab closure. Running a scan requires a server account.

## Run your first scan

1. Open **Projects → New project**. To analyze Code Sentinel itself, enter `https://github.com/Nishantliftz/Code_sentinel`, choose TypeScript and MVC, then save.
2. Review **Architecture** and **Rules**. Layer names and folder mappings determine which imports the rules match.
3. Open **Analysis history → Start analysis**. When the scan completes, inspect **Dependencies** and **Violations**.
4. Filter by rule or severity. After you change the code, push your changes to the repository’s default branch and run a new scan.

The web app reads the public GitHub repository’s latest default-branch archive. Local edits are visible only through an [API source snapshot](backend/API.md). The scanner parses source files without running the submitted project. It resolves relative imports, while package imports and path aliases appear as external nodes.

## Built-in rules

| ID | Finding | Default severity |
| --- | --- | --- |
| CS001 | Controller imports a repository directly | High |
| CS002 | Service depends on a controller | High |
| CS003 | Database access outside the repository layer | Critical |
| CS004 | Circular dependency | Critical |
| CS005 | UI component imports a database module | High |
| CS006 | Functions have matching token sequences above the configured threshold | Medium |

The rule engine determines findings. Optional AI guidance can explain them. Without an AI key, the API provides local explanations. See [provider settings and data sent to the provider](backend/README.md#configuration) before enabling AI.

## Project layout

| Location | Responsibility |
| --- | --- |
| [package.json](package.json) | Shared setup, startup and verification commands |
| [frontend/src/](frontend/src/) | React, TypeScript, Vite and Tailwind UI with React Flow and Recharts |
| [frontend/src/services/](frontend/src/services/) | Axios API client and development-only demo workspace |
| [backend/src/analysis/](backend/src/analysis/) | Source scanning, TypeScript parsing, dependency graph and rules |
| [backend/src/services/](backend/src/services/) | Accounts, project configuration, analysis jobs and reporting |
| [backend/src/repositories/](backend/src/repositories/) | MongoDB connection, Mongoose schemas and data access |
| [backend/test/](backend/test/) | API, rule engine and architecture regression tests |

## Verify the checkout

```sh
npm run check
```

This builds both applications and runs the backend tests with a temporary database. See [Contributing](CONTRIBUTING.md) for individual commands and troubleshooting.
