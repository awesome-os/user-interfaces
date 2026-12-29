# Upstream Attribution — `components/ide-feega`

- **Source:** [`andreabuttarelli/feega`](https://github.com/andreabuttarelli/feega) (`0.3.0`)
- **License:** `Apache-2.0` (preserved verbatim in [`LICENSE`](./LICENSE))
- **Mode:** Independent frontend-only hardfork for the Awesome-OS UI app catalog.

## Bloat Stripped on Hardfork
- **Cut ~96% by size (`~115 MB` → `4.4 MB`, `10,694` → `807` files):**
  - Pass 1 (outer repo): dropped `landing/`, `docs/`, `web-docs/`, `web-blog/`, `supabase/`, `cloud/`, `relay/`, `desktop/`, `mobile/`, `cli/`, `npx/`, `plugins/`, `site-extension/`, `experiments/`, `inspect/`, `vendor/`, `.claude/`, `.agents/`, `.github/`, `Dockerfile`, `docker-compose.yml`, `vercel.json`.
  - Pass 2 (inner SaaS/backend): dropped `src/lib/{admin,apple-sign-in,auth,cloud,cloud-env,crm,github-account,onboarding,server,supabase,team}`, `src/routes/{api,auth,cli,cloud-vm,login,oauth,onboarding,pair,welcome,account,mobile}`, `src/instrumentation.server.ts`, `src/hooks.server.ts`, `src/test/no-live-supabase.ts`.
- **Removed tracking, billing & database dependencies:** `@microsoft/clarity`, `@sentry/sveltekit`, `@vercel/analytics`, `@vercel/sandbox`, `stripe`, `@supabase/ssr`, `@supabase/supabase-js`, `pg`, `@electric-sql/pglite`, `@types/pg`, `@vivari/core`.
- **Added Awesome-OS seam:** `src/lib/storage-port.mts` (`StoragePort` + `createMemoryStoragePort()`), ready to bind to `cas`, `git`, `opfs`, or `posix`.
