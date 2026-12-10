---
name: finalize-task
description: Use when finishing a RepoLens coding phase, bug fix or feature; verify changes and update the task tracker.
---

# Finalize task

1. Inspect git diff/status or file changes if no git repository exists. Check scope, unintended files and secrets without printing credentials.
2. Run relevant targeted tests and the root lint, test and build scripts if present. Capture actual results and fix failures caused by the change; do not hide unrelated failures.
3. Check API compatibility, authorization, coverage labeling and UI controls as applicable.
4. Update TASKS.md with evidence; mark only verified criteria. Update docs if contracts or run commands changed with approval.
5. Report changed files, commands and outcomes, remaining blockers and the next incomplete phase. No false success, commit, push or deploy.
