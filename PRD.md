# RepoLens — Product Requirements

Normative details: SPEC.md sections 1, 4, 6, 8, 9, 12.

## Problem and audience

Developers need to understand unfamiliar public JS/TS repositories before contributing.
RepoLens provides bounded, reproducible, explainable analysis without executing code or relying on an AI service.

## User flow

1. Open landing page; sign in with GitHub.
2. Paste a public repository URL; validate and show metadata.
3. Request a bounded scan of the default branch at an immutable commit.
4. View real report: summary, coverage, score, metrics, files, dependencies, issues and recommendations.
5. Filter issues, inspect graph and export PDF/JSON.
6. Reopen or delete own saved reports from history.

## MVP acceptance

| Feature | Expected behavior                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------------------- |
| OAuth   | Real GitHub login, logout and protected routes                                                                          |
| Scan    | Supported files parsed; limits, skipped files and failures visible                                                      |
| Health  | Versioned heuristic with actual deductions and provisional state                                                        |
| Graph   | Directed import edges, zoom/pan and SCC cycle groups                                                                    |
| Issues  | Unused imports, complexity >10, cycles, eligible unused dependency candidates and confirmed unresolved relative imports |
| Files   | Path tree and per-file scan status/metrics                                                                              |
| History | Owner-scoped list, details and delete                                                                                   |
| Export  | Real report PDF/JSON, including limitations; no internal user IDs                                                       |
| UI      | Responsive, accessible, functional controls and loading/error/empty states                                              |

## Explicit exclusions

Private repos, non-JS/TS languages, confirmed dead-code detection, vulnerability auditing, automatic refactoring, repo comparison, AI suggestions, background workers, paid services. These are not MVP requirements. Do not create placeholder UI for them.

## Success criteria

Reproducible install; fixtures verify real algorithms; manual GitHub OAuth and small repo scan; report ownership and limits tested; deployment verified only after user authorization. No invented usage metrics or outcomes.
