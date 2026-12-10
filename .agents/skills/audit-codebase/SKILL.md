---
name: audit-codebase
description: Use to review, debug, refactor or simplify the RepoLens implementation without changing its intended functionality.
---

# Audit codebase

1. Read SPEC.md and inspect existing project files and working tree. Separate verified defects from suggestions.
2. Check layer boundaries, duplicate code, dead imports, dependencies, actual routes, authorization, analyzer invariants and error handling.
3. Prioritize security/data correctness, broken functionality, then maintainability. Cite local file paths and line numbers when possible.
4. Apply only scoped, authorized fixes; verify references before removing files or exports. No speculative mass rewrites or destructive git commands.
5. Run targeted tests and full checks as available. Report remaining risks and actual verification results.
