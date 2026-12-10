# RepoLens

Understand any codebase before touching a single line of code.

RepoLens is a planned MERN application for explainable static analysis of public JavaScript and TypeScript GitHub repositories. This package contains the engineering specification and agent configuration, not a working or deployed application.

## Start with Antigravity

1. Extract the ZIP into the project root (merge carefully if a repo already exists; review diffs before overwriting files).
2. Open that folder in Antigravity; check that AGENTS.md and .agents rules/skills are discovered.
3. Read START_HERE.md and send its prompt to the agent.
4. Track evidence and blockers in TASKS.md. SPEC.md defines the fixed architecture and scope.

## Intended functionality

GitHub login, bounded repository scan, health score, import graph and cycles, unused import/dependency candidates, complexity metrics, issue filters, file tree, saved report history, PDF/JSON exports.

## Local run (after phase 1 scaffolds scripts)

```powershell
npm install
Copy-Item .env.example .env
# Configure credentials locally without sharing them.
npm run dev
npm run lint
npm test
npm run build
```

Node 22 LTS and npm required. Register local GitHub OAuth application and create Atlas M0 database; see SPEC.md §10–11 and docs/deployment.md. Never commit .env.

## Deployment

Target: one Render free web service, MongoDB Atlas free tier. Free tier quotas/cold starts apply; confirm current terms before provisioning. No payment method or upgrade without approval. No live URL exists yet in this kit.

## Limitations

Static analysis is limited to supported file types and scan budgets. Scores are a documented heuristic, not a security or runtime correctness guarantee. Partial scans are labeled. No analyzed code is executed.
