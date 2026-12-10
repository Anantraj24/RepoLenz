---
name: implement-analyzer
description: Use for Babel parsing, imports, dependency graph, Tarjan cycles, complexity, unused code candidates, health scoring or scan coverage.
---

# Implement analysis engine

1. Read SPEC.md sections 3–4 and 5 plus docs/analysis-rules.md. Preserve rule IDs and score formula.
2. Build a minimal pure function with explicit inputs and outputs; no Express, database, network or executable repository code.
3. Distinguish unsupported/unknown from missing; preserve source location metadata without retaining source content in reports.
4. Add small deterministic fixtures for positive, negative and ambiguous cases. Calculate expected outputs independently.
5. Check bounded inputs, deterministic ordering, nested function behavior, SCC self-loops and partial coverage when relevant.
6. Run tests; document limitations and update TASKS.md with observed evidence.
