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

## Zero-Vite Native CustomElements (`elements/` + `docs/`)
- Replaced the Vite/SvelteKit shell with 4 zero-dependency native Web Components: `<feega-studio>`, `<feega-canvas>`, `<feega-properties-panel>`, and `<feega-diff-panel>`.
- Supports Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`), `StoragePort` auto-save/restore (`localStorage` in browser, memory fallback), CSS copy, JSON snapshot export/import (file picker & drag-and-drop), in-place Reset, and font/opacity/padding/radius/color/text inspection.
- Ships a W3C PWA manifest (`docs/manifest.webmanifest` + `docs/icon.svg`) compatible with `react-native-osmium`'s `createPwaStore()` + `launchPwaWindow()`.
- Verified via `node --test components/ide-feega/elements/diff-model.test.mjs` and deployed to `https://awesome-os.github.io/user-interfaces/`.
