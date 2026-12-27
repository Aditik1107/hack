# MeritIQ — AI-Powered Blind Hiring Platform

**Skills Matter More Than College Names.**

MeritIQ is an AI-powered blind hiring platform that helps companies evaluate applicants through practical assignments, verified understanding, weighted rankings, blind shortlisting, controlled post-lock identity reveal, interviews, final hiring decisions, and recruitment analytics.

## Implemented Modules (Steps 1–20)

- **Week 1 — 3D Landing & Brand Experience**: Three.js / React Three Fiber interactive scenes (with WebGL and `prefers-reduced-motion` fallbacks), light/dark theme switcher, responsive layout, and `/`, `/how-it-works`, `/about` routes.
- **Week 2 — Registration, Authentication & Role-Based Dashboards**: Supabase Auth (`signup`, `login`, email verification, password recovery, adaptive Remember Me session), server-managed `users` roles (`applicant` | `company`), `applicant_profiles`, `applicant_skills`, `applicant_projects`, `applicant_resumes`, `companies`, `company_documents`, and private Storage buckets (`applicant-resumes`, `company-documents`).
- **Week 3 — Campaigns, Applications & Assignment Workspace**: Multi-step hiring campaign wizard, AI JD assistant, blind opportunity browser, campaign-scoped anonymous IDs (`anonymous_applicant_id`), private `assignment-submissions` & `campaign-references` Storage buckets, assignment workspace, and transparent browser-visibility integrity signals.
- **Week 4 — AI Evaluation, Weighted Ranking & Blind Shortlisting**: Trusted Node backend (`server/ai-evaluation-server.mjs`), file parsers (`.pdf`, `.zip`, `.docx`, `.ipynb`, source code) + SSRF-hardened URL reader, 10 submission-grounded technical questions, configurable 100%-sum ranking engine, and immutable `shortlist_snapshots` with audit logs.
- **Week 5 & Steps 19–20 — Controlled Identity Reveal, Interviews, Decisions, Closure & Analytics**: Post-lock `identity_access_logs`, interview scheduling & rubric feedback (`/company/interviews`, `/applicant/interviews`), final decisions/offers/campaign closure (`/company/campaigns/:campaignId/decisions`, `/applicant/applications/:applicationId/result`), and zero-PII company recruitment analytics (`/company/analytics`) with CSV/Markdown exports.

## Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   - Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from **Supabase -> Project Settings -> API Keys**.
   - **Never** expose `sb_secret_...`, `service_role`, database passwords, or AI API keys in `VITE_*` variables.
3. **Run database migrations in Supabase SQL Editor**
   - Follow `supabase/README.md` (`002` through `011` in numeric order).
4. **Start frontend & evaluation backend**
   ```bash
   npm run dev
   npm run ai-server
   ```

## Testing & Verification

```bash
npm run typecheck
npm run build
node --test server/*.test.mjs
```

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket (confirm `.env.local` is ignored by `.gitignore`).
2. Import the repository into **Vercel** with:
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Set **Environment Variables** in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - Optional (if deploying `server/ai-evaluation-server.mjs` separately): `VITE_AI_EVALUATOR_ENDPOINT` and `VITE_AI_JD_ANALYZER_ENDPOINT`
4. Add your production domain to **Supabase -> Authentication -> URL Configuration -> Site URL & Redirect URLs** (`https://your-domain.vercel.app/**`).
5. `vercel.json` is preconfigured with SPA rewrites (`/(.*) -> /index.html`) and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
