# First Antigravity Prompt

Copy this into Antigravity after opening the project root:

> Build RepoLens according to AGENTS.md, SPEC.md, PRD.md, ARCHITECTURE.md and TASKS.md. Inspect the existing workspace and git status first. Treat SPEC.md as authoritative and do not invent features, dependencies, API routes, schemas, metrics or test outcomes. Use the start-task skill, identify the first incomplete phase, then implement only that phase. Verify current package APIs using official documentation. Preserve existing working code and never execute code from analyzed repositories. Run all relevant checks, use the finalize-task skill, update TASKS.md with actual evidence and report blockers. Do not deploy, push or create paid resources. Do not move to the next phase until checks pass or blockers are explicitly recorded. Begin with P0.

For later sessions: "Read AGENTS.md and TASKS.md. Use start-task, implement the next incomplete phase from SPEC.md, and finalize with real checks."

Skills are discovered from .agents/skills. Request them by name in natural language if not selected automatically. No legacy workflow commands are required.
