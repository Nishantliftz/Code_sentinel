# Code Sentinel backend

Node.js, Express 5, TypeScript and MongoDB. Use Node 22.19 or later. From the backend directory run

```sh
npm ci
npm run dev
```

The server listens on http://localhost:5000/api and permits the Vite origin http://localhost:5173. A browser visit to a protected route without a token returns 401. See [the API guide](API.md) for a working example and every route.

## Frontend integration

Use the folder containing this backend's package.json. The lockfile supports `npm ci` on a fresh checkout. No migrations or seed commands are needed. Mongoose creates collections and indexes as needed. A new account starts empty. The default development command handles MongoDB startup as described below. Use `npm run build` and `npm test` in a separate terminal to verify the backend.

In the repository root (the Vite application) set these values in .env.local and restart Vite with `npm run dev` after installing its dependencies with `npm ci`.

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api
VITE_DEMO=false
```

Sign out of demo mode and register a server account. Default CORS permits localhost and 127.0.0.1 on port 5173 over HTTP. A configured deployed origin is matched exactly. The API root requires authentication and serves JSON.

## Configuration

Copy [.env.example](.env.example) to `.env` to override defaults. Keep this file on the server. Only the API URL belongs in Vite configuration.

- `PORT` defaults to 5000. The server binds to IPv4 loopback.
- `MONGODB_URI` defaults to `mongodb://127.0.0.1:27017/code_sentinel`. With this default, if the connection is refused, `npm run dev` starts a local MongoDB via mongodb-memory-server-core with persistent WiredTiger data under `~/.code-sentinel/mongo`. The first run can download a large MongoDB binary. Use an installed MongoDB or a custom URI to avoid this download. The local fallback has no database authentication and is for trusted development machines only.
- `JWT_SECRET` should be a random secret of at least 32 characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. The example placeholder or a missing key generates a temporary development key. Restarts then invalidate tokens. Production rejects a missing key or placeholder. `JWT_EXPIRES_IN` defaults to 7d.
- `FRONTEND_URL` must be the exact browser origin without a trailing slash.
- `AI_API_KEY` enables optional explanations via an HTTPS OpenAI-compatible chat completions service using `AI_BASE_URL` and `AI_MODEL`. The provider receives file count and grouped rule IDs, titles, severities and counts. Keep confidential information out of rule titles. The service sends no source bodies. Advice is generated per rule. Missing credentials, invalid replies and provider errors leave local explanations available.

## Verification and operation

- `npm test` uses a temporary MongoDB database, HTTP integration tests, parser fixtures and mocked AI calls. Tests require permission to open loopback sockets. The integration test sets its own frontend origin independently of your local ports.
- `npm run build` compiles to dist. Run `npm start` with NODE_ENV set to production, a permanent signing secret and an accessible MongoDB. Place a TLS reverse proxy with rate limits in front of the loopback listener for external use.
- Use one API process per database. At startup it marks unfinished jobs failed. Up to three jobs can be active. AST work is synchronous within each background job and can delay other requests. For higher throughput move jobs to isolated workers with a durable queue.
- Deleting a project removes its analysis history. Changing the architecture type restores the new preset and retains the project's rules. Existing reports retain their original findings.
- Dashboard totals cover all retained history, including repeated scans. Health starts at 100. Each critical finding deducts 20 points and each other finding deducts 5, averaged over completed scans. The result is rounded and capped at zero on the low end.

## Analysis scope

The scanner reads a public GitHub HEAD archive or a submitted snapshot entirely in memory. It never runs build scripts, package managers or source files. Private repositories can be analyzed through a snapshot provided by an authorized client. No filesystem paths or arbitrary remote hosts are fetched.

Supported files include JS, JSX, TS, TSX, MJS, CJS, MTS and CTS. The TypeScript parser collects declarations, static imports, re-exports, literal dynamic imports and literal require calls. Relative paths resolve against scanned files with extension and index lookup. Package names and aliases remain external. Computed imports and runtime calls are outside the graph. Syntax errors fail a scan. Duplicate detection compares tokenized function bodies, ignoring formatting and comments. It can flag similar boilerplate and misses renamed variables. To add a language, implement the Parser interface in src/analysis/parser and extend scanner and resolver handling.

Ignored paths include hidden directories, node_modules, vendor, build, dist, out, target, coverage, generated directories named __generated__, minified files and declaration files. Limits include 7 MiB JSON, 25 MiB compressed and 80 MiB expanded archives, 1,500 source files, 512 KiB per source, 5 MiB total source, 10,000 imports, 5,000 findings and 12 MB serialized report data. Split larger projects into snapshots.
