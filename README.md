# ResurrectCI

Use one workspace to edit a project, run code, review changes, and deploy to a connected server. The app uses one React router, an authenticated project API, and the ResurrectCI reviewer. Bookmarks under `/cloud/` redirect to the equivalent workspace routes.

## Start the platform

Use Node.js 24, npm, Git, Docker with Linux containers, Bash, and OpenSSL. On Windows, use WSL with Docker Desktop integration for the full stack. Run these commands at the repository root.

```sh
npm ci
npm run cloud:install
npm run dev:all
```

Open [ResurrectCI](http://127.0.0.1:3000/). The launcher creates a local PostgreSQL container with a persistent volume on the first run. It preserves existing server configuration. Keep both backend environment files private. Development is intended for a trusted machine with Docker available.

The downloaded archive also includes a prebuilt browser preview. With Node.js installed, run `npm run preview:local` and open [the local preview](http://127.0.0.1:4173/). This works without any account, network connection or dependency install. To use server features, follow the full setup above. Browsers keep local files separate for each origin and port. Export your work before changing origins.

## Workspace

| Route | What you can do |
| --- | --- |
| `/editor` | Edit browser files, see an isolated HTML preview, run JavaScript, and download a ZIP. Local changes autosave in this browser. The browser terminal supports `help`, `ls`, `cat`, `pwd`, `open`, `run` and `clear`. |
| `/editor?tool=compiler` | Check types, compile and run a standalone TypeScript file with the bundled Monaco worker. |
| `/dashboard` | Create a saved project or import a GitHub repository. Use **Save to cloud** in the editor to review and copy local files. Keep an index.html entry and use up to 200 files and folders within the 5 MB request limit. Each file can contain up to 512 KB. |
| `/projects/:id` | Use the same editor with Git, the coding agent and a Docker terminal. The shell starts from a temporary copy. Save persistent edits in the editor. |
| `/checks` | Review saved files, inspect latest deployment status, and browse GitHub Actions runs and open pull requests. |
| `/deployments/:id` | Start a deployment explicitly, follow the logs and inspect repair history. |
| `/settings`, `/settings#ssh`, `/vm` | Connect GitHub, configure SSH to an existing EC2 instance, and monitor server health. |

## Integrations

Set optional provider keys in the running workspace API environment or `cloud/backend/.env`. Restart the API after changing them.

- GitHub OAuth uses `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `GITHUB_CALLBACK_URL`. For local development, register `http://127.0.0.1:3000/cloud/api/github/callback`. Set `FRONTEND_URL` to the browser origin. Git pushes apply selected saved files only. Files omitted during import and deletions are left untouched on the remote.
- File and pull request reviews use `GROQ_API_KEY`. A review sends up to 40,000 characters to Groq on request. Results appear in the workspace without posting comments. The coding agent uses `OPENAI_API_KEY`, `OPENAI_BASE_URL` and `OPENAI_MODEL` when configured, or Groq otherwise. Embedding search requires a compatible embedding provider.
- For AWS, supply the target host, SSH port, username and key through **AWS & SSH**. Connecting can install Docker and Nginx on that host. Use a server you control and restrict SSH access. Importing a project does not deploy it.

## Build and verification

```sh
npm run lint
npm test
npm run build
npm run preview
```

The production web app is built from `cloud/frontend` into `dist`. Monaco assets are bundled locally. `npm run preview` serves that build on port 3000 and expects the APIs to be running. `npm run dev` starts just the frontend. Stop any other process on the selected port first.

For a custom host, serve the web app with SPA fallback. Proxy `/cloud/api/*` and `/cloud/ws/*` to the private workspace API on port 3001, stripping the `/cloud` prefix and supporting WebSocket upgrades. The compatibility API listens on port 5000 under `/api/*`. Keep the database and Docker socket private. Static hosting alone supports browser tools only.

The original [CI design](cloud/docs/ci-background.md) and [infrastructure notes](cloud/README.md) are available for reference.
