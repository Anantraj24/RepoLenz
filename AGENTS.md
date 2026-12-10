# RepoLens — Agent Instructions

## Project

RepoLens is a public GitHub JavaScript/TypeScript repository static-analysis tool.
Read SPEC.md before implementation; it is the normative engineering contract.
Read PRD.md for scope, ARCHITECTURE.md for navigation, TASKS.md for progress.
If summaries conflict with SPEC.md, follow SPEC.md and correct the summaries.
Explicit user-approved scope changes must be recorded in SPEC.md first.

## Stack

- Node.js 22 LTS (>=22.12), JavaScript ESM, npm workspaces: client and server.
- React, Vite, Tailwind CSS 4, React Router, TanStack Query, Zustand.
- Recharts, @xyflow/react, @dagrejs/dagre, Lucide React, jsPDF + AutoTable.
- Express 5, MongoDB Atlas, Mongoose, GitHub OAuth, express-session, connect-mongo.
- Octokit, Babel parser/traverse, Zod, Helmet, express-rate-limit, Pino.
- Vitest, Supertest, ESLint, Prettier, GitHub Actions.
- Single Render free web service + Atlas M0; no paid API or infrastructure.
- Resolve actual compatible package versions; commit generated npm lockfile.

## Commands (after scaffold)

- npm install (initial dependency resolution); npm ci (subsequent installs)
- npm run dev; npm run lint; npm test; npm run build; npm start
- Use cross-platform npm scripts; never assume a fixed absolute path.

## Architecture and naming

- client/src: pages, components, api, hooks, store, utils.
- server/src: routes, controllers, services, analysis, models, middleware.
- Routes -> controllers -> services -> pure analyzers; no circular layer imports.
- Components PascalCase; functions camelCase; file names follow SPEC.md.
- Use the exact API, schema, limits and scoring rules in SPEC.md.

## Always

- Inspect existing files, git status and TASKS.md before edits; preserve user work.
- Implement one phase at a time; use real data and explicit partial-scan states.
- Verify package APIs against official docs and installed versions.
- Validate inputs, enforce report ownership, rate limits, time and byte budgets.
- Add meaningful tests for new logic; run lint, tests and build before claiming done.
- Update TASKS.md only with observed evidence; document blocked checks separately.
- State files changed, commands run, failures, blockers and remaining work.

## Never

- Invent endpoints, packages, metrics, features, credentials or test results.
- Execute, install, import or evaluate code from repositories being analyzed.
- Persist raw scanned source, expose tokens, or edit real .env without permission.
- Add paid services, new architectural layers or runtime dependencies outside spec without approval.
- Use fake live dashboards, TODO-only features, silent fallbacks or dead buttons.
- Claim full coverage, confirmed dead code or a successful deployment without proof.
- Push, deploy, delete unrelated files or reset user changes without approval.
