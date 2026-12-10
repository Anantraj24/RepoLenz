---
trigger: always_on
description: Evidence-driven testing and completion criteria for RepoLens.
---

# Verification rules

- Write deterministic Vitest fixtures for algorithms; use Supertest for HTTP contracts and owner isolation.
- Mock provider transport in CI; no real OAuth credentials or GitHub calls in automated tests.
- Assert actual expected values; never mock the analyzer itself to demonstrate correct analysis.
- Cover edge cases: partial coverage, invalid URLs, aliases, self-loops, parse failures, timeouts and unauthorized access.
- Run relevant checks plus npm run lint, npm test and npm run build after scripts exist. Missing commands are blockers, not passes.
- Record exact commands, exit status and test counts. Never mark a task complete on inspection alone if execution is required.
