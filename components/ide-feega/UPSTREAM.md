# Upstream Attribution — `components/ide-feega`

- **Source:** [`andreabuttarelli/feega`](https://github.com/andreabuttarelli/feega) (`0.3.0`)
- **License:** `Apache-2.0` (preserved verbatim in [`LICENSE`](./LICENSE))
- **Mode:** Independent frontend-only hardfork for the Awesome-OS UI app catalog.

## Bloat Stripped on Hardfork
- **Removed ~92% of upstream files** (`10,694` → `~2,010` files, `~115 MB` → `~8.8 MB`): dropped marketing (`landing/`), docs/blog (`docs/`, `web-docs/`, `web-blog/`), SaaS backend (`supabase/`, `cloud/`, `relay/`), wrappers (`desktop/`, `mobile/`, `cli/`, `npx/`, `plugins/`, `site-extension/`), agent meta-dirs (`.claude/`, `.agents/`), and vendor tarballs (`vendor/`).
- **Removed tracking, billing & database dependencies:** `@microsoft/clarity`, `@sentry/sveltekit`, `@vercel/analytics`, `@vercel/sandbox`, `stripe`, `@supabase/ssr`, `@supabase/supabase-js`, `pg`, `@electric-sql/pglite`, `@types/pg`, `@vivari/core`.
- **Removed billing/DB scripts:** `db:migrate`, `db:types`, `sandbox:base`, `analytics`, `test:stripe-grants`, `test:credit-expiry`, `test:seat-billing`, `test:billing-rls`, `test:invite-client`.
