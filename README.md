# InterviewGoal

**InterviewGoal** is a Cloudflare Workers + Cloudflare D1 + Static Assets **ExamGoal-inspired Computer-Based Test (CBT) & Mock Interview Platform** built for two job tracks (**QuantDeveloper** and **SDE/SWE**), featuring a hierarchical topic roadmap, persistent PIN login, Daily Mocks curated by the admin, Weakness Remix drills, single-call Gemini evaluation (`gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`), and deep ExamGoal error analytics.

## Architecture (Free-Tier Optimized)

- **Static Assets (`./out`):** Next.js App Router (`output: "export"`) serves every page, chart, and component directly from Cloudflare Static Assets — **0 Worker requests** on navigation or UI clicks.
- **Single Edge Worker (`worker/index.ts`):** Hono API under `/api/*` (`run_worker_first: ["/api/*"]`) handling auth cookies, D1 queries, mock assembly, and single-call Gemini grading.
- **Cloudflare D1 (`interviewgoal-db`):** Stores users, shared question bank (`for_swe` / `for_quant` flags), daily mock dates (`daily_date`), mocks, evaluation reports, and per-user settings (`migrations/0001_init.sql`).
- **In-Test Auto-Save:** Answer drafts, palette states, flags, and elapsed stopwatches save continuously to `localStorage` during the exam and sync to D1 only when you click **Submit Test**.

## Roles & Topic Roadmap

- **Tracks:** `QuantDeveloper` and `SDE/SWE`.
- **Interactive Roadmap Tree (`/roadmap`):** Derived from `Quant-Developers-Resources` + shared SWE/Systems fundamentals. Click any leaf topic to filter or launch a drill directly, or view the full track bank.
- **Shared Cross-Role Questions:** Leaves tagged for both `SDE/SWE` and `QuantDeveloper` automatically populate both tracks when the admin imports questions.
- **Authentication:** Username + 4-digit PIN with persistent 30-day HTTP-only signed session cookie (`ig_session`).
  - Regular users self-register on first login (optionally gated by `INVITE_CODE`).
  - **Admin account:** Username `admin`, PIN `6724` (overridable via `ADMIN_PIN` secret). Only `admin` can add or delete questions in the shared Question Bank and seed the **Daily Mock**.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure local Worker secrets (never commit `.dev.vars` or `.env.local`):
   ```bash
   cp .dev.vars.example .dev.vars
   # Fill in GEMINI_API_KEY and a random 32+ char AUTH_SECRET
   ```
3. Build static assets and apply local D1 migrations:
   ```bash
   npm run build
   npm run cf:migrate:local
   ```
4. Start local Cloudflare Worker + Assets dev server:
   ```bash
   npm run cf:dev
   ```
   Open [http://localhost:8787](http://localhost:8787).

## Cloudflare Production Deployment

1. Verify `wrangler.jsonc` points to your D1 `database_id` (currently configured for `interviewgoal-db`).
2. Authenticate Wrangler and apply remote D1 migrations:
   ```bash
   npx wrangler login
   npm run cf:migrate:remote
   ```
3. Set encrypted Worker secrets in Cloudflare (stored out of Git):
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put AUTH_SECRET
   # Optional signup gate for public deployments:
   npx wrangler secret put INVITE_CODE
   ```
4. Build and deploy:
   ```bash
   npm run cf:deploy
   ```

## Automatic Deploy on Every Push (GitHub Actions)

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically typechecks, lints, builds `./out`, applies pending D1 migrations, and deploys to Cloudflare Workers on every push to `main`.

Configure these two repository secrets in **GitHub → Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` — Cloudflare API Token with **Edit Cloudflare Workers** and **D1 Edit** permissions
- `CLOUDFLARE_ACCOUNT_ID` — Your Cloudflare Account ID

*(Worker runtime secrets `GEMINI_API_KEY`, `AUTH_SECRET`, and optional `INVITE_CODE` stay stored exclusively in Cloudflare and are preserved across deployments.)*

## Scripts

- `npm run dev` — Run Next.js frontend locally (without `/api/*` Worker unless proxied; prefer `npm run cf:dev` for full stack)
- `npm run build` — Static export to `./out`
- `npm run typecheck` — Typecheck both browser/Next.js and Cloudflare Worker targets
- `npm run lint` — Run ESLint
- `npm run cf:dev` — Run Wrangler local Worker + Static Assets + local D1
- `npm run cf:deploy` — Build `./out` and deploy Worker + Assets to Cloudflare
