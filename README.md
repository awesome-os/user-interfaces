# `awesome-os/user-interfaces`

Frontend-only UI components & application catalog for **Awesome-OS / Osmium**.
Each component lives independently under `components/<name>/` with outer SaaS, telemetry, billing, and backend bloat stripped.

## Catalog

| Component | Upstream | License | Kind | Description |
| :--- | :--- | :--- | :--- | :--- |
| [`components/ide-feega`](./components/ide-feega) | [`andreabuttarelli/feega`](https://github.com/andreabuttarelli/feega) | `Apache-2.0` | `frontend-only` | Visual design-in-codebase IDE frontend (SvelteKit core, stripped of Supabase/Stripe/Sentry/Clarity/Vercel/desktop/mobile/docs bloat) |

## Component Contract
Every `components/<name>/` directory ships:
- `awesome-component.json` — catalog metadata (`id`, `kind`, `upstream`, `upstreamLicense`, `strippedPackages`)
- `UPSTREAM.md` — clear attribution + bloat-removal ledger
- `LICENSE` — original upstream license preserved verbatim
- Clean frontend source only (no SaaS billing, no analytics trackers, no database migrations)
