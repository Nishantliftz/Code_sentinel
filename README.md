# Code Sentinel

A React and TypeScript client for the separate Code Sentinel Express service.

## Try the frontend without a server

Run `npm run dev` and click **Continue with demo account** on either authentication screen. No password is required. The development preview stores your projects, architecture settings and rules in sessionStorage for that tab. Refreshing keeps them. Signing out or closing the tab clears them. Demo changes never sync to the server. Analysis, dependency discovery and AI reports require the real server. The production build excludes the demo.

## Connect your teammate’s backend

1. Keep the two projects in separate folders with their own package.json and dependencies. They can stay in separate Git repositories. If sharing a single repository, use sibling frontend/ and backend/ folders.
2. In a separate terminal, follow the backend README to set up its database and server environment, install dependencies and start Express. Keep signing keys and database credentials on the server.
3. If both projects run on the same computer, use the default API URL below. If the server runs on your teammate’s computer, use a reachable shared development API URL ending in /api in .env.local. localhost always refers to the computer running the browser.
4. Set `VITE_DEMO=false` in .env.local to hide the demo option. Restart Vite. Have your teammate allow the exact Vite origin in CORS, including the port. For example, http://127.0.0.1:5173 and http://localhost:5173 are distinct origins.
5. Sign out of the demo and register a real account. Verify login, page reload, and project creation. Compare the payloads below with the server if any requests fail.

## Local setup

Use Node.js 22 and npm. From this directory run

```sh
npm install
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173). Run the Express backend separately on port 5000. Allow the actual frontend origin in CORS, including preflight requests, Authorization and Content-Type headers, and GET, POST, PATCH, PUT and DELETE.

The frontend defaults to the API URL shown in .env.example

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api
```

Override in .env.local and restart Vite to change the API. Vite embeds this URL at build time. Keep secrets out of VITE_ variables. Use `npm run build` to type-check and bundle into dist, then `npm run preview` to serve that build locally. Configure the production host to serve index.html for client routes.

## Integration assumptions

The supplied API specifies endpoints and envelopes. Check the following payload conventions against your server before deployment. See [interfaces](src/types/index.ts) and [Axios service](src/services/api.ts) for exact field names.

- Return `{success:true,data:...}` or `{success:false,error:{code,message}}`. Lists are arrays directly under data. IDs are strings and timestamps are ISO dates. Empty collections use empty arrays. Mutations without a result can use HTTP 204.
- Registration sends name, email and password (minimum eight characters). Login sends email and password. Login returns data.token. Registration falls back to login if it returns no token. GET /auth/me returns the user directly. The JWT is stored in localStorage under sentinel.jwt and sent as a Bearer token. Authenticated 401 responses clear the session. Logout clears local credentials. The contract provides no revocation or refresh route.
- Projects use name, description, repositoryUrl (HTTP or HTTPS), language and architectureType. The server assigns id and createdAt. Repository access and credentials are managed by the backend.
- Architecture returns the configuration or null for an unconfigured project. Layers, allowedDependencies, forbiddenDependencies and constraints are arrays of strings. Each dependency line uses source → target. The server should keep the project architectureType in sync. Rules use ruleId, description, severity and enabled, with id for mutations when provided.
- Starting an analysis sends an empty POST and expects an analysis with an id. Return newest analyses first. Pending, queued, starting, processing, running and in-progress jobs are polled every three seconds. Progress and architectureHealth are percentages from 0 to 100.
- Dashboard stats include totals, architectureHealth, recentProjects, recentAnalyses and violationDistribution keyed by severity. Dependency nodes use id, label and type. Edges reference source and target IDs and carry an allowed boolean.
- AI recommendations use the selected analysis's violation payload. Include aiExplanation, rootCause, riskAssessment, suggestedCorrection and recommendations (string array) when available. There is no separate AI endpoint.

## Smoke check with a running backend

Register or sign in, create a project, save layers and rules, start analysis, then inspect the dependency map and filter its report. Compare the dashboard against GET /dashboard/stats. Sign out and verify that visiting /projects redirects to /login. For connection errors check the base URL, port and CORS origin first.
