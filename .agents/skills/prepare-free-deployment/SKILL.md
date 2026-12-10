---
name: prepare-free-deployment
description: Use when preparing, reviewing or explicitly authorized to deploy RepoLens on Render and MongoDB Atlas free tiers.
---

# Prepare free deployment

1. Read SPEC.md sections 8, 10–12 and docs/deployment.md; verify current official free tier terms and runtime configuration.
2. Ensure root scripts, health endpoint, production client serving, injected PORT and environment validation work; run lint/tests/build.
3. Check render.yaml and OAuth callback; use secrets only in secure provider settings, never commit them.
4. Prepare instructions or config. Do not create services, push, deploy, upgrade, add payment information or change access without explicit permission.
5. After an authorized deployment, verify real live health, OAuth, scan, history and export. Label missing credentials or failed checks. Record verified URL only when available.
