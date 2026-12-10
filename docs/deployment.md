# Free deployment target

One Render Node web service serving the Vite build and API, and MongoDB Atlas M0. See ../SPEC.md §10–11 for exact environment and commands. Free plans have quotas and cold starts; confirm current terms.

## Prerequisites

- Application phases implemented and verified; Node 22 compatible lockfile.
- GitHub repository, Render and Atlas accounts; explicit user approval before provisioning/pushing.
- GitHub OAuth app for local development and production callback; MongoDB connection URI and strong session secret configured privately.

## Target configuration

- Build: npm ci --include=dev && npm run build
- Start: npm start
- Health: /api/health
- Plan: free; bind 0.0.0.0 to injected PORT.
- Production APP_ORIGIN and GITHUB_CALLBACK_URL must match the actual HTTPS Render hostname.
- Restrict database network access as supported; disclose any wider access requirement.
- No external paid worker or artificial keepalive.

## Verification

Check live landing and health, OAuth, bounded scan of a small public repo, saved history, report export and deletion. Record actual URL and failures. No service has been deployed by this starter kit.

Official docs: https://render.com/docs/free ; https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/ ; https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
