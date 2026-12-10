# RepoLens — Engineering Specification v1.0

## 0. Instructions for Antigravity

Act as a senior full-stack engineer building RepoLens, a real, deployable MERN developer tool. This specification is the source of truth. Inspect any existing repository before changing it. Do not overwrite working code without reviewing it. Implement in phases; after each phase run the build, lint and tests and fix failures. Never invent an API, package, import, feature, metric, secret or test result. Consult official documentation for package APIs; use compatible stable releases and commit the actual npm lockfile. No placeholder buttons, simulated analysis, fabricated dashboard numbers, fake authentication, TODO-only features, paid dependencies or claims that deployment succeeded without verifying it. If a requirement is unsupported, report the blocker and implement an explicitly labelled safe fallback or leave the feature out of the UI. Maintain TASKS.md as an implementation checklist with actual verification results. Use straightforward readable JavaScript ES modules. Do not create unnecessary abstraction layers, duplicated utilities or empty directories. Do not execute any analyzed repository code, install its dependencies or use its config as executable code. Do not push changes or create paid resources unless the user authorizes that action.

## 1. Product and scope

RepoLens: Understand any codebase before touching a single line of code. Analyze a public GitHub repository at an immutable commit and produce explainable static-analysis results. JavaScript, JSX, TypeScript and TSX only in v1. Private repositories, comparison, AI, cross-project analysis, package vulnerability auditing, automatic refactoring and persistent background jobs are out of scope for v1. A public landing page is accessible without login; GitHub login is required for analysis and saved results. A user can open, filter, export and delete only their own reports. The demo environment may include a clearly marked synthetic fixture report, never a fake live result.

## 2. Technology decisions

- Node.js 22 LTS (at least 22.12), npm workspaces, JavaScript ESM, one root package-lock.json.
- Client: React, Vite, @vitejs/plugin-react, Tailwind CSS 4 with @tailwindcss/vite, react-router-dom, @tanstack/react-query, zustand (only UI preferences, not duplicated server state), lucide-react, recharts, @xyflow/react, @dagrejs/dagre, jspdf, jspdf-autotable.
- Server: express 5, mongoose, express-session, connect-mongo, @octokit/rest, @babel/parser, @babel/traverse, zod, helmet, express-rate-limit, pino, pino-http, dotenv. Use built-in Node crypto, path.posix, fetch and AbortController where appropriate; no shell commands in analysis.
- Quality: eslint, @eslint/js, globals, eslint-plugin-react-hooks, eslint-plugin-react-refresh, prettier, vitest, supertest; optionally @testing-library/react, @testing-library/user-event, jsdom and mongodb-memory-server (tests only; use a disposable Mongo instance if binary download is unavailable).
- Use actual published versions resolved from npm, verify peer dependencies and commit the lockfile. Do not invent version numbers or mix Tailwind v3 and v4 instructions. Use npm ci after lockfile creation.
- Deployment: one free Render Node web service serves both Express API and the Vite production build; MongoDB Atlas M0 free cluster. Same origin in production, Vite dev proxy in development. No Redis, worker service, paid API, cron or container deployment required.

## 3. Architecture and processing

Browser -> React -> same-origin Express /api -> auth/validation/rate limits -> controllers -> repository/report services -> GitHub adapter + pure static analyzer -> MongoDB.

Request-driven bounded scan, not a background job system. POST /api/analyses runs the scan and returns a persisted result ID. Frontend shows an indeterminate loading state, not fake percentage progress. The API returns a clear timeout or partial report if limits are reached. No in-memory job status that claims persistence. Cache by userId + repositoryId + commitSha + analyzerVersion; check access and return an existing report if available. Resolve current default branch to a commit SHA before scanning. Historical reports do not silently change. If the same scan is requested twice, use a single-process in-flight key and unique DB index; catch duplicate-key races and return the existing document. Do not describe this as a distributed lock.

### Pipeline

1. Parse a GitHub repository URL (https://github.com/OWNER/REPO, optional trailing slash or .git); reject other hosts, credentials, query strings, fragments, arbitrary paths and clone URLs. Never fetch the submitted URL directly.
2. Fetch repository metadata from GitHub REST; reject private, missing, empty or inaccessible repositories. Get default branch, commit and tree SHA. Fetch recursive Git tree; respect `truncated` and do not claim full coverage when truncated.
3. Select regular blobs (mode 100644 or 100755). Exclude symlinks, submodules, binary files, node_modules, dist, build, coverage, .next, vendor, minified files and generated declarations. Deterministically prioritize source files and root package.json. Limit scan to 40 eligible source files, 100 KiB per file, 2 MiB total decoded source, at most 3 concurrent GitHub calls, max 10,000 tree entries processed, 25-second overall scan budget, 1 active scan globally and 1 per user. Make caps constants/config with safe upper bounds; tune with real measurements. GitHub tree response itself must have a bounded read budget (e.g. 5 MiB) enforced before JSON parsing, using a capped transport if Octokit does not support that directly. Set per-request timeout and cancel outstanding I/O on deadline. Stop gracefully if a quota is reached. Source file errors are recorded individually. No raw source persistence, no local checkout, no zip extraction.
4. Fetch selected blobs by SHA using the official GitHub API; validate encoding and size before and after decoding. Source content is untrusted data. A server-side optional public-read GitHub token is used only for public repository fetches; if absent, use unauthenticated access and handle rate limits explicitly. Never use a token embedded in the client.
5. Parse selected files using Babel with sourceType unambiguous and extension-appropriate TS/JSX options. Catch parse failures. Traverse AST for import/export declarations, literal require calls and literal dynamic imports. Nonliteral imports are recorded as unsupported; no evaluation. Capture named/default/namespace import bindings, external package roots and source locations.
6. Resolve relative imports only, with deterministic exact paths, .js/.jsx/.ts/.tsx extensions and index files. Use POSIX path normalization and prevent traversal above root. Recognize Node built-ins and external package names separately; normalize scoped packages to @scope/name. Mark aliases, conditional resolution, workspace packages and unsupported resolution as unknown; distinguish known repository files excluded by scan limits from missing paths. Build graph only among successfully analyzed files. Do not report an unresolved alias as a confirmed missing file.
7. Run Tarjan strongly connected components in O(V+E); cycles are SCCs of size >1 or self-loop SCCs. Return groups, not invented paths. Graph edges directed importer -> imported; deduplicate edges. Exports, dynamic loading, barrel files and entrypoints limit dead-code detection. Only report possible unreferenced exports as optional future candidates; v1 must not claim confirmed dead code.
8. Compute per-function cyclomatic complexity estimate: base 1 + if/else-if, for/for-in/for-of/while/do-while, catch, nondefault switch cases, conditional expressions and logical &&/||/??. Do not count nested functions in parent totals. Flag functions with score >10; label estimate and show rule. File metrics include successfully parsed files, physical lines (empty file = 0), functions, imports, average/max complexity (null when no functions). No global invented quality metrics.
9. Detect unused import bindings using Babel scope binding references. Side-effect-only imports are never flagged; type-only/unsupported JSX or ambiguous binding contexts must be skipped or explicitly treated as uncertain. Detect possible unused root package.json runtime dependencies by comparing with observed external package imports. Only enable this when root manifest is valid and relevant source coverage is complete; otherwise mark unavailable. Do not claim npm packages are safe to remove: scripts, tooling, dynamic usage and config may use them. Exclude devDependencies from this rule.
10. Generate deterministic issue records and a rule-based score. Store report metadata, graph, issues, metrics, coverage and score version. Never store entire source or secrets. Return report ID.

## 4. Scoring and issue contract

Each issue: { id, ruleId, severity: 'info'|'low'|'medium'|'high', confidence: 'confirmed-pattern'|'candidate', title, message, path: string|null, line: number|null, evidence: string|null, recommendation }. Evidence must be bounded metadata, not source snippets or secrets. Stable id derived from ruleId/path/line/normalized target. Cycle severity medium, high complexity medium, unused import low, unused package candidate info. Rule IDs: CIRCULAR_DEPENDENCY, HIGH_COMPLEXITY, UNUSED_IMPORT, POSSIBLY_UNUSED_DEPENDENCY, UNRESOLVED_RELATIVE_IMPORT (only confirmed local resolution failure with adequate metadata; otherwise coverage note), PARSE_FAILURE (coverage note, not a quality penalty).

Score is a project-defined heuristic, not an industry standard. Start 100; subtract min(30, 6*cycleGroups), min(30, 3*highComplexityFunctions), min(20, 2*unusedImports), min(10, 2*unusedDependencyCandidates), min(10, 2*confirmedUnresolvedRelativeImports). Clamp 0..100. If any scored rule is unavailable, tree truncated, files skipped because of limits, parse failures or timeouts, show score as provisional (or null if no successfully parsed files) and do not treat unavailable rules as verified zero issues. Report exact deductions and missing categories. Version `v1`. No comparison between scores with incompatible coverage/rule versions.

Coverage: { treeTruncated, eligibleFiles, attemptedFiles, analyzedFiles, skippedFiles, parseFailures, skippedReasons, limitations, status: 'complete'|'partial'|'unsupported' }. Eligible count is a lower bound when tree enumeration incomplete. `complete` means all eligible files in the supported scan scope were successfully analyzed; it does not imply all runtime behavior was checked. UI always displays coverage, limitations and analyzer version.

## 5. Repository layout

```text
repolenz/                           # Repository name: RepoLenz (root npm package: repolenz)
├── .github/workflows/ci.yml
├── .gitignore
├── .editorconfig
├── .prettierrc.json
├── .nvmrc
├── .env.example
├── eslint.config.js
├── package.json
├── package-lock.json                 # generated by npm, never hand-written
├── render.yaml
├── README.md
├── LICENSE                           # MIT if owner approves this choice
├── TASKS.md
├── SPEC.md                           # copy this specification
├── docs/
│   ├── architecture.md
│   ├── api.md
│   ├── analysis-rules.md
│   └── deployment.md
├── client/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── public/favicon.svg
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles/index.css
│       ├── api/
│       │   ├── http.js
│       │   ├── auth.api.js
│       │   ├── analyses.api.js
│       │   └── github.api.js
│       ├── routes/ProtectedRoute.jsx
│       ├── layouts/
│       │   ├── PublicLayout.jsx
│       │   └── AppLayout.jsx
│       ├── pages/
│       │   ├── LandingPage.jsx
│       │   ├── LoginPage.jsx
│       │   ├── DashboardPage.jsx
│       │   ├── NewAnalysisPage.jsx
│       │   ├── AnalysisPage.jsx
│       │   ├── HistoryPage.jsx
│       │   └── NotFoundPage.jsx
│       ├── components/
│       │   ├── common/
│       │   │   ├── Button.jsx
│       │   │   ├── Card.jsx
│       │   │   ├── Badge.jsx
│       │   │   ├── Input.jsx
│       │   │   ├── LoadingState.jsx
│       │   │   ├── ErrorState.jsx
│       │   │   ├── EmptyState.jsx
│       │   │   └── ConfirmDialog.jsx
│       │   ├── layout/
│       │   │   ├── Sidebar.jsx
│       │   │   └── Header.jsx
│       │   └── analysis/
│       │       ├── RepositoryForm.jsx
│       │       ├── RepositorySummary.jsx
│       │       ├── HealthScore.jsx
│       │       ├── CoverageNotice.jsx
│       │       ├── MetricsGrid.jsx
│       │       ├── DependencyGraph.jsx
│       │       ├── DependencyNode.jsx
│       │       ├── FileTree.jsx
│       │       ├── IssueTable.jsx
│       │       ├── IssueFilters.jsx
│       │       ├── ComplexityChart.jsx
│       │       ├── CycleGroups.jsx
│       │       ├── Recommendations.jsx
│       │       └── ExportMenu.jsx
│       ├── hooks/
│       │   ├── useAuth.js
│       │   └── useAnalyses.js
│       ├── store/uiStore.js
│       ├── utils/
│       │   ├── graphLayout.js
│       │   ├── reportExport.js
│       │   └── format.js
│       └── tests/
│           ├── RepositoryForm.test.jsx
│           └── CoverageNotice.test.jsx
└── server/
    ├── package.json
    ├── src/
    │   ├── server.js
    │   ├── app.js
    │   ├── config/
    │   │   ├── env.js
    │   │   ├── database.js
    │   │   ├── session.js
    │   │   └── logger.js
    │   ├── routes/
    │   │   ├── index.js
    │   │   ├── auth.routes.js
    │   │   ├── github.routes.js
    │   │   └── analyses.routes.js
    │   ├── controllers/
    │   │   ├── auth.controller.js
    │   │   ├── github.controller.js
    │   │   └── analyses.controller.js
    │   ├── services/
    │   │   ├── auth.service.js
    │   │   ├── github.service.js
    │   │   ├── repository.service.js
    │   │   └── analysis.service.js
    │   ├── analysis/
    │   │   ├── index.js
    │   │   ├── limits.js
    │   │   ├── selectFiles.js
    │   │   ├── parser.js
    │   │   ├── extractImports.js
    │   │   ├── resolveImports.js
    │   │   ├── buildGraph.js
    │   │   ├── detectCycles.js
    │   │   ├── calculateComplexity.js
    │   │   ├── detectUnusedImports.js
    │   │   ├── detectUnusedDependencies.js
    │   │   ├── calculateMetrics.js
    │   │   ├── calculateHealthScore.js
    │   │   └── generateIssues.js
    │   ├── models/
    │   │   ├── User.js
    │   │   └── Analysis.js
    │   ├── middleware/
    │   │   ├── requireAuth.js
    │   │   ├── requireSameOrigin.js
    │   │   ├── validate.js
    │   │   ├── rateLimit.js
    │   │   ├── notFound.js
    │   │   └── errorHandler.js
    │   ├── validators/
    │   │   ├── github.schema.js
    │   │   └── analysis.schema.js
    │   └── utils/
    │       ├── AppError.js
    │       ├── githubUrl.js
    │       └── boundedFetch.js
    └── tests/
        ├── fixtures/
        │   ├── sample-repository.json
        │   └── source-files.js
        ├── unit/
        │   ├── githubUrl.test.js
        │   ├── selectFiles.test.js
        │   ├── parser.test.js
        │   ├── resolveImports.test.js
        │   ├── detectCycles.test.js
        │   ├── complexity.test.js
        │   ├── unusedImports.test.js
        │   ├── unusedDependencies.test.js
        │   └── healthScore.test.js
        └── integration/
            ├── auth.test.js
            ├── github.test.js
            └── analyses.test.js
```

### File responsibility and dependencies

`main.jsx` mounts React, Router and QueryClient; `App.jsx` defines pages, layouts and protected routes. `http.js` is the only client HTTP wrapper (relative `/api`, credentials same-origin, JSON/error handling); feature API files define endpoint calls. Hooks own Query keys, mutations and invalidation. `uiStore` stores theme/sidebar preference only. Pages compose real data and components, no duplicated fetch logic. `graphLayout.js` turns graph into React Flow nodes/edges using Dagre; do not persist coordinates. `reportExport.js` generates PDF/JSON from fetched report and sanitizes filenames; no backend PDF browser dependency. `AnalysisPage` includes Overview, Dependencies, Issues, Files tabs via URL query parameter. `FileTree` displays scanned/known supported paths and clear coverage labels, not an invented entire repository tree.

`server.js` loads validated environment, connects DB, starts HTTP listener and graceful shutdown. `app.js` assembles middleware and API routing (API 404 before SPA fallback), serves `client/dist` in production using Express 5-compatible fallback syntax. `routes` bind validation and controllers; controllers map HTTP to service calls. `auth.service` implements OAuth exchange, user lookup/upsert. `github.service` is the official GitHub API adapter, rate limit and bounded response handling; `repository.service` resolves commit, selects and fetches blobs. `analysis.service` handles ownership, cache, concurrency, persistence and orchestration. `analysis/index.js` runs pure analysis functions; analyzers never import Express/Mongoose or call GitHub. `limits.js` defines bounded work. `models` contain Mongo schemas and indexes. `middleware` handles cross-cutting security. `validators` contain Zod request schemas. `boundedFetch.js` enforces I/O timeout/response byte caps using AbortController and streams; when used as Octokit transport, check real Octokit API and tests. `AppError` standardizes safe code/status/message; never expose raw stack traces or token-bearing provider errors. No generic repository/DAO layer needed beyond Mongoose and services.

## 6. API contract

All API routes under `/api`. JSON success `{ data: ... }`; errors `{ error: { code, message, requestId } }`. Use safe HTTP status codes. Return no HTML from unknown API route. OAuth endpoints redirect instead of JSON on successful navigation.

| Method | Endpoint                   | Auth | Contract                                                                                         |
| ------ | -------------------------- | ---- | ------------------------------------------------------------------------------------------------ |
| GET    | /health                    | no   | 200 `{data:{status:'ok'}}` if DB ready, 503 otherwise                                            |
| GET    | /auth/github               | no   | start OAuth, store state in session and redirect                                                 |
| GET    | /auth/github/callback      | no   | validate state, exchange code, regenerate session, redirect to /dashboard; safe failure redirect |
| GET    | /auth/me                   | yes  | `{data:{id,githubLogin,avatarUrl}}`                                                              |
| POST   | /auth/logout               | yes  | destroy session, clear cookie; `{data:{ok:true}}`                                                |
| GET    | /github/repository?url=... | yes  | public metadata only; validate URL and rate limit                                                |
| POST   | /analyses                  | yes  | body `{repositoryUrl}`; 201 new report / 200 cached `{data:{id,status,cacheHit}}`                |
| GET    | /analyses?page=1&limit=10  | yes  | paginated summaries, sorted createdAt desc, limit max 20; `{data:{items,page,limit,total}}`      |
| GET    | /analyses/:id              | yes  | complete authorized report; invalid ID 400, missing/nonowned 404                                 |
| DELETE | /analyses/:id              | yes  | delete own report, 204 no body                                                                   |

Create errors: INVALID_URL 400, UNAUTHENTICATED 401, ORIGIN_FORBIDDEN 403, REPOSITORY_NOT_FOUND 404, UNSUPPORTED_REPOSITORY 422, ANALYSIS_BUSY 429, RATE_LIMITED 429, GITHUB_UNAVAILABLE 502, SCAN_TIMEOUT 504 if no meaningful partial report, INTERNAL_ERROR 500. A partial report is a successful persisted result with explicit partial status, not a fake complete result. Use Retry-After if known. No `/analyze` aliases or undocumented endpoints. No server PDF endpoint; export client-side.

## 7. MongoDB data model

`users`: _id ObjectId, githubId String unique required, githubLogin String, avatarUrl String, createdAt/updatedAt. No passwords, email or OAuth access token required. GitHub identity by numeric stable ID, not mutable username.

`analyses`: _id, userId ObjectId required, repository: {githubId:String, owner, name, fullName, url, defaultBranch, commitSha, description, stars, forks, primaryLanguage}, analyzerVersion:String, status:'complete'|'partial'|'unsupported', coverage: object (contract above), metrics: object (physicalLines, functions, imports, maxComplexity, averageComplexity, analyzedFiles, cycleGroups), graph:{nodes:[{id,path,complexity,lines}],edges:[{source,target}],cycleGroups:[[path]]}, files:[{path,status,lines,complexity}], issues:[issue contract], score:{value:number|null,provisional:boolean,version,deductions,unavailableRules}, recommendations:[{ruleId,title,description}], createdAt/updatedAt. Explicit Mongoose sub-schemas and validation, disable unnecessary nested _ids. Limit stored report BSON to a conservative 1 MiB; cap issues with a recorded omitted count and preserve scoring counts independently. Never truncate silently. Index `{userId:1,createdAt:-1}` and unique `{userId:1,'repository.githubId':1,'repository.commitSha':1,analyzerVersion:1}`. Every report query includes userId. Cache only complete reports by default; replace partial cached result on an authorized rerun using same unique key and documented update semantics. Max 20 reports per user (return clear quota error and allow deletion), per-user daily scan quota 5 as a v1 default. Enforce under single-process concurrency; rate limits reset on restart unless backed by persistence. Sessions collection managed by connect-mongo with TTL; do not implement a separate Session model.

## 8. Authentication and security

GitHub OAuth web application flow, minimum scopes for public identity, no private repo scope. Generate a random state with Node crypto, store in server session with short expiry, constant-time compare when practical and single-use; reject missing/mismatched state. If provider supports PKCE for selected OAuth flow, implement it following official docs, do not invent parameters. Exchange code server-side with GitHub and fetch /user; discard OAuth access token after identity retrieval (does not revoke remote grant). Regenerate session ID after login, save before redirect. Session cookie `repolens.sid`, HttpOnly, SameSite=Lax, Secure in production, path /, max age 7 days; configure trusted proxy for Render's actual proxy topology. Mongo-backed sessions, secret at least 32 random bytes, no MemoryStore in production. Configure OAuth callback exactly to deployed origin. Reject open redirects; use fixed local redirect destinations. Mutating requests require authenticated session and exact allowed Origin (no wildcard) as CSRF mitigation; OAuth callback uses state instead. Local Vite proxy forwards browser origin; configure local origin accordingly. Use Helmet, strict CSP compatible with React Flow and app resources, JSON body cap 16 KiB, rate limiting and a scan concurrency cap. Redact auth headers, cookies, query secrets and OAuth codes from logs; log request ID, status, timing. Never log source text. Validate owner/repo, ObjectIds, pagination; prevent mass assignment and NoSQL injection. React renders repository content as text (no dangerouslySetInnerHTML), never execute code. GitHub avatar URLs allowed only over HTTPS from expected host. Restrict outbound GitHub fetches to fixed API hosts and reject unexpected redirects. No credential in VITE_* variables or git history.

## 9. UI requirements

Professional desktop-first developer dashboard with responsive mobile layout. Dark/light theme, charcoal/slate background, restrained indigo accent, readable neutral colors, 8px spacing rhythm, clear keyboard focus, accessible contrast. No glassmorphism overload, gradient spam, unnecessary icons or fake metrics. Landing: product, actual supported capabilities, GitHub sign in. Dashboard: new scan, recent reports and aggregate metrics computed from real saved reports. New analysis: URL field, validation, submit, loading/error states and limits note. Report overview: repository identity, commit SHA and date, score with provisional state, coverage, metrics, recommendations. Dependencies tab: zoom/pan/fit, node selection, directed arrows, highlight cycle groups, show external/unsupported imports separately. Issues: filter by severity/rule/path, sort and clear evidence/recommendation. Files: hierarchical paths with status and metrics. History: pagination, report links and delete confirmation. Export: PDF includes metadata, score/limitations/metrics, issue summaries, analyzer version; JSON is full report without internal user IDs or sensitive fields. Make buttons genuinely functional and provide loading, empty, error and rate-limit states. Use fixture data only on a visibly labeled demo, never as fallback for failed live API.

## 10. Environment and run commands

Root `.env.example` (server reads root .env in dev explicitly; production uses environment variables):

```dotenv
NODE_ENV=development
PORT=5000
APP_ORIGIN=http://localhost:5173
MONGODB_URI=
SESSION_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:5173/api/auth/github/callback
GITHUB_API_TOKEN=
```

Vite dev proxy `/api` -> `http://localhost:5000`; ensure OAuth callback goes through Vite origin. Use root workspaces `client`, `server` (`repolenz`, `repolenz-client`, `repolenz-server`); root scripts `dev` (run both via concurrently, add it as a dev dependency), `build` (client build), `start` (server start), `test`, `lint`, `format`. Server dev uses `node --watch`; start uses `node src/server.js`. Root lockfile generated by npm. For local development: `npm install`, copy `.env.example` to `.env` (PowerShell `Copy-Item .env.example .env`), configure actual credentials, `npm run dev`, `npm test`, `npm run lint`, `npm run build`. Do not hardcode path E:\ or assume OS-specific bash commands in package scripts. `node_modules`, `.env`, logs, coverage, dist ignored. Never commit actual secrets. For tests mock GitHub transport; never require real API tokens in CI.

## 11. Free deployment

Render one Node web service: root directory repository root; build `npm ci --include=dev && npm run build`; start `npm start`; plan free; health path `/api/health`; server bind `0.0.0.0` and injected PORT. `render.yaml` defines service with `runtime: node`, `plan: free`, build/start and health check; secrets configured via dashboard (`sync: false` for required secrets), no paid database or worker. Pin compatible Node 22.x via .nvmrc or Render documented setting and `engines` field; verify actual runtime. Production APP_ORIGIN=https://YOUR-SERVICE.onrender.com, GITHUB_CALLBACK_URL=https://YOUR-SERVICE.onrender.com/api/auth/github/callback. Create a separate production GitHub OAuth app for this callback if needed. No CORS required for same-origin architecture. Create Atlas M0 cluster, dedicated least-privilege DB user, configure network access for Render outbound IP ranges as supported; if wide access is unavoidable, disclose it, use strong unique credentials and TLS. No automatic upgrades. Use Render free subdomain, not a purchased domain. Free service can cold-start after 15 idle minutes, may restart, and has resource and monthly-hour limits; no always-on guarantee. Atlas free cluster storage is 512 MB; cap reports and monitor quota. No artificial keep-alive pings. Verify live landing, OAuth, scan of a small public JS repo, persisted history, exports and health after actual deployment; document deployed URL only after success. User must supply/create GitHub OAuth credentials and Atlas connection string via secure environment settings.

Official references: https://render.com/docs/free ; https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/ ; https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api ; https://docs.github.com/en/rest/git/trees ; https://vite.dev/guide/ ; https://reactflow.dev/learn/concepts/building-a-flow

## 12. Implementation phases and acceptance tests

1. Scaffold workspaces, UI shell, docs, env schema, Express health and Mongo connection. Verify install, lint and build. No secrets committed.
2. OAuth and protected pages. Test state mismatch, replay, session regeneration, logout and unauthorized requests. Use real OAuth for manual verification, mock provider in CI.
3. Repository API and bounded GitHub adapter. Test URL host attacks, missing/empty repo, GitHub rate limit, truncated tree, byte caps, excluded files, malformed encoding, timeout and partial fetch. Never fetch arbitrary host.
4. Pure analyzer. Fixtures cover ESM/CJS/TS/JSX, relative imports/index resolution, external scoped imports, alias uncertainty, dynamic imports, two-file cycle/self-loop/acyclic graph, syntax errors, nested functions, side-effect and type-only imports, missing manifest and incomplete coverage. Check expected scores and deductions. Fixture expected results must be calculated from fixture code, not mocked into production.
5. Persistence and API integration. Verify owner isolation for list/get/delete, cache at immutable SHA, duplicate scan, quotas, validation and no source stored. Verify partial/unsupported status and no fake complete score.
6. Dashboard/graph/reports. Verify actual report data, filters, graph rendering, PDF/JSON output, mobile layout, keyboard navigation and network error recovery. Use real report sample for manual testing and explicit synthetic fixtures for unit tests.
7. CI and deployment. GitHub Actions checkout/setup Node, npm ci, lint, test and build. Validate no secrets in bundle or repository; deploy only after checks and explicit authorization. Verify service after deployment. README: features, architecture, analysis algorithm, limitations, setup, actual screenshots/links and honest verification checklist.

Definition of done: no critical broken paths; reproducible install; tests run with real recorded outcomes; all visible MVP actions work; scope/coverage transparent; source not executed; authorization tested; deployment instructions reproducible. Never claim production-ready scalability or recruiter ratings without evidence. Give final implementation summary, actual commands run, files changed, test outcomes, remaining blockers and deployment status.
