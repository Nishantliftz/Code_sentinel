# Contributing to Code Sentinel

Start with the [quick start](README.md#quick-start). Each app has its own package and lockfile under `frontend/` or `backend/`. The root package provides shared commands. Run the following commands from the root.

## Development checks

| Command | Purpose |
| --- | --- |
| `npm run build` | Type-check and bundle the frontend |
| `npm --prefix backend run build` | Compile the API |
| `npm --prefix backend test` | Run tests against a temporary MongoDB instance |
| `npm run check` | Run all three in sequence |

If the database test cannot download MongoDB and you have an installed binary, point `MONGOMS_SYSTEM_BINARY` at it. In PowerShell use `$env:MONGOMS_SYSTEM_BINARY = (Get-Command mongod.exe).Source` before running the checks.

## Local configuration

The defaults work together on ports 5173 and 5000. To override them, copy [frontend/.env.example](frontend/.env.example) to `frontend/.env.local` and [backend/.env.example](backend/.env.example) to `backend/.env`. Restart the affected servers after changing either file.

- Set `VITE_API_BASE_URL` to the API URL including `/api`. Use `VITE_DEMO=false` to hide the preview button.
- Set `FRONTEND_URL` to the browser origin, including its port and without a trailing slash. If Vite changes ports, update this setting too.
- Keep database credentials, signing keys and AI keys in the backend environment only. Vite embeds public frontend variables at build time.
- If sessions end after restarting the API, configure a persistent `JWT_SECRET` following the [backend guide](backend/README.md#configuration).

## Making changes

1. Sync with the latest `main` and create a branch for your change.
2. Keep Mongoose imports and database queries under `backend/src/repositories/`. Put business logic in services. The architecture regression test checks backend source and test files against the default MVC rules.
3. For API changes, update the [API guide](backend/API.md), [frontend types](frontend/src/types/index.ts) and [Axios client](frontend/src/services/api.ts) together.
4. Run `npm run check`. For UI changes, verify registration, page refresh, project editing and a scan against a public test repository. Confirm that the report and dashboard agree.
5. Review `git diff --cached` before committing. Exclude local environment files, database files, dependency directories and generated builds. Include test results and relevant screenshots in your pull request.
