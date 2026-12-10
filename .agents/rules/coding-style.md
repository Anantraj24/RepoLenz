---
trigger: always_on
description: RepoLens code organization and maintainability constraints.
---

# Coding rules

- Use ESM JavaScript and small named functions with descriptive names. Avoid unnecessary class abstractions or generic repositories.
- Follow the exact layout and module boundaries in SPEC.md §5; keep analysis pure and independent of HTTP/database.
- Client requests go through api/http.js; TanStack Query owns server state. Zustand owns only UI preferences.
- Use actual installed package exports and documented APIs; do not guess imports or install speculative dependencies.
- Avoid redundant wrappers, duplicate utilities, huge components and empty placeholders. Prefer simple readable code.
- Do not silently change API contracts, env names or score formulas. Update SPEC.md first for approved changes.
