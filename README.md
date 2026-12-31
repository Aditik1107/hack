<div align="center">

<img src="public/favicon.svg" alt="MeritIQ Logo" width="76" height="76" />

# MeritIQ — Proof Over Pedigree

**Hire on verified skills, not college names.**  
*A blind, skills-first hiring platform built for GDG DIT × Incursion 2027 (`TRACK 03 · FH-4: Fair Hiring`) by **Team Ukadiche_Modak.py**.*

[![Live App](https://img.shields.io/badge/Live_App-meritiq.vercel.app-C8FF2E?style=for-the-badge&logo=vercel&logoColor=090A0B&labelColor=090A0B)](https://meritiq.vercel.app)
[![Judge Demo](https://img.shields.io/badge/Zero--Login_Judge_Demo-%2Fdemo-C8FF2E?style=for-the-badge&labelColor=18181B)](https://meritiq.vercel.app/demo)
[![Demo Video](https://img.shields.io/badge/Demo_Video-3:10_Full_HD-EF4444?style=for-the-badge&logo=googledrive&logoColor=white&labelColor=18181B)](https://drive.google.com/file/d/1a6bthqf9ZR17uzPIAfxZcFkgJrO12Sps/view?usp=drivesdk)
[![Tests](https://img.shields.io/badge/Backend_Tests-32%2F32_Passing-22C55E?style=for-the-badge&labelColor=18181B)](#-testing--verification)

[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 6](https://img.shields.io/badge/Vite-6.0_+_PWA-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_23_RLS_Migrations-3ECF8E?style=flat-square&logo=supabase&logoColor=black)](https://supabase.com)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-COCO--SSD_Proctoring-FF6F00?style=flat-square&logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)

[Live Prototype](https://meritiq.vercel.app) · [Zero-Login Judge Demo](https://meritiq.vercel.app/demo) · [Human Review Queue](https://meritiq.vercel.app/reviewer) · [Demo Video (3:10)](https://drive.google.com/file/d/1a6bthqf9ZR17uzPIAfxZcFkgJrO12Sps/view?usp=drivesdk) · [Database Setup](supabase/README.md)

</div>

---

## Table of Contents

1. [The Problem](#1-the-problem)
2. [How MeritIQ Works (4-Stage Blind Pipeline)](#2-how-meritiq-works-4-stage-blind-pipeline)
3. [FH-4 Must-Show Demo & Bonus Verification](#3-fh-4-must-show-demo--bonus-verification)
4. [Key Features Implemented](#4-key-features-implemented)
5. [System Architecture](#5-system-architecture)
6. [Judge Access & Live Demo Credentials](#6-judge-access--live-demo-credentials)
7. [Repository Structure](#7-repository-structure)
8. [Technology Stack](#8-technology-stack)
9. [Local Development & Database Setup](#9-local-development--database-setup)
10. [Testing & Verification](#10-testing--verification)

---

## 1. The Problem

India graduates millions of students every year, yet early-career hiring continues to filter candidates primarily by **college brand** and **résumé keywords** before evaluating real capability:

| Evidence Source | Finding |
| :--- | :--- |
| **NITI Aayog (Aug 2026)** | Graduate unemployment at **13%** overall and **20.4%** among graduate women. |
| **India Skills Report 2026** | Overall graduate employability sits at **56.35%**, yet employers still struggle to find job-ready talent. |
| **CEGA Working Paper WPS-245 (2024)** | Field experiment sending **16,944 résumés** to **1,412 job postings** found mid-tier college rankings offered **zero callback advantage** over unranked colleges. |
| **Access Gap** | Capable Tier-2 and Tier-3 graduates frequently apply on **low-end mobile phones over 2G/3G networks** and are more comfortable in **Indian languages**. |

**MeritIQ** removes pedigree bias at the database layer: candidates prove job-ready skill through real work tasks, follow-up verification, and proctored coding checks—while **name, college, and grades stay sealed until human reviewers lock the shortlist**.

---

## 2. How MeritIQ Works (4-Stage Blind Pipeline)

```mermaid
flowchart LR
    A["Applicant Applies"] --> B["DB-Level Blind Shield<br/>(Campaign ID: MI-XXXX)"]
    B --> C["Stage 1: Practical Task<br/>(100-Pt Rubric + Line Citations)"]
    C --> D["Stage 2: 6-Format Quiz<br/>(Work-Grounded Authorship)"]
    D --> E["Stage 3: Coding OA<br/>(Company Unlock + TF.js Guardrails)"]
    E --> F["Stage 4: Post-OA Check<br/>(Live Code Verification)"]
    F --> G["100%-Sum Weighted Ranking<br/>+ Rings RP-4 SHA-256 Proof"]
    G -->|Contradiction Flagged| H["Blind Human Review Queue<br/>(/reviewer · Zero AI Auto-Reject)"]
    G -->|Verified| I["Human Shortlist Lock"]
    H --> I
    I --> J["Audited Identity Reveal<br/>(identity_access_logs)"]
```

---

## 3. FH-4 Must-Show Demo & Bonus Verification

Judges can verify every **Incursion 2027 FH-4** requirement immediately with **zero login** at **[meritiq.vercel.app/demo](https://meritiq.vercel.app/demo)** and **[meritiq.vercel.app/reviewer](https://meritiq.vercel.app/reviewer)**.

### Synthetic Shortlist Comparison (*Junior Python Dev — Duplicate Detection + Edge Cases*)
> **Disclaimer:** *Simulated Shortlist — Not an Actual Hiring Decision. College tier is displayed strictly inside the comparison demo and stripped before blind scoring, Rings RP-4 hashing, and ranking.*

| Blind ID | Demo Comparison Tier | Résumé Baseline | MeritIQ Blind Outcome | Why the Shortlist Flipped |
| :--- | :--- | :--- | :--- | :--- |
| **`A7F3`** | Tier-3 Regional College | **Rejected** *(Pedigree filter)* | **94% Selected (IN)** | `O(n)` hash-set deduplication with Unicode NFC + `None` guards (**lines 14–19**) & consistent Stage-2 authorship answers. |
| **`C21B`** | Elite Tier-1 Institute | **Selected** *(Brand/GPA filter)* | **42% Out (OUT)** | Quadratic `O(n^2)` loop times out at `n = 50,000`, crashes on `None`, shadows Python `list`. |
| **`9D40`** | Elite Tier-1 Institute | **Selected** *(Pedigree/keywords)* | **Review Pending (HOLD)** | Clean `O(n)` submission (88/100), but Stage-2 quiz contradicted lines 8–19 → routed to **[Human Review Queue](/reviewer)** for mandatory human adjudication. |

### All 3 FH-4 Bonus Criteria Implemented

| Bonus Criterion | Live Implementation in MeritIQ |
| :--- | :--- |
| **1. Bias Audit of Scoring** | **Fairness & Bias Audit** tab inside `/demo` and `/company/analytics` displays a **0.98 Disparate Impact Ratio** (`49% / 50%` on synthetic cohort `n = 200`: Tier-1 `50/100`, Tier-2/3 `49/100`), inside the **0.80–1.25** four-fifths parity band, targeting a **65%** cut in time-to-shortlist. |
| **2. Rings RP-4 Proof-of-Work Ledger** | Chained **SHA-256 hash-only receipts** (`v`, `anon_id`, `event`, `ts`, `prev`, `artifact_fingerprint` — **0 bytes PII**) generated via Web Crypto API and persisted in `rp4_proof_ledger` with verifiable **RP-4 Verified** pills. |
| **3. Tier-2 City Onboarding Pilot** | Structured rollout roadmap (**100+ initial candidates & 5+ employers per Tier-2 hub**) across **Phase 2** (*Pune, Nagpur, Nashik, Indore*) and **Phase 3** (*Jaipur, Coimbatore, Kochi, Bhopal*), powered by offline PWA support and automatic WhatsApp/Telegram job syndication. |

---

## 4. Key Features Implemented

- **Database-Level Blind Shield & Audited Reveal:** Campaign-scoped `anonymous_applicant_id` (`MI-XXXX`), strict Supabase Row-Level Security across **23 SQL migrations**, Google OAuth + Email Auth, immutable `shortlist_snapshots`, and server-gated post-lock reveals logged in `identity_access_logs`.
- **4-Stage Anti-Ghostwriting Pipeline:** Practical assignments (`MeritIQ-generated` or `Company-provided`), 6-format work-grounded quizzes (MCQ, Bug Spotter, Code Output Trace, Pipeline Ordering, Trade-Off Matrix, Short Answer), company-unlocked **Stage 3 Coding OA** with **TensorFlow.js (`COCO-SSD`)** webcam & tab-switch guardrails, and Stage 4 post-OA authorship verification.
- **Line-Level Rubric Code Evidence:** Expandable split-pane **View Code Evidence** drawer maps every weighted rubric criterion (*Correctness 30, Approach 25, Quality 15, Edge cases 15, Understanding 15*) straight to highlighted source lines so hiring teams never rely on opaque scores.
- **Blind Human Review Queue (`/reviewer`):** Contradictory quiz responses are held for side-by-side code vs. answer adjudication (**Approve / Hold / Reject**) with mandatory reason logging and Rings RP-4 hash chaining—zero AI auto-rejections.
- **Auto-Post New Jobs to All Socials + Public `/jobs/:campaignId`:** Publishing a hiring campaign automatically syndicates tailored copy across **LinkedIn, X (Twitter), WhatsApp, Telegram, and Instagram**, generates a downloadable **1080×1080 branded PNG poster** on HTML5 Canvas, supports optional **Make / Zapier / n8n / Buffer** webhooks, and publishes a zero-login `/jobs/:campaignId` landing page.
- **2G/3G Offline-Resilient PWA & Indian Languages:** `vite-plugin-pwa` (Workbox) app-shell caching, network-aware video skipping (`slow-2g`, `2g`, `3g`, `Save-Data`), IndexedDB/`localStorage` offline draft autosave with **`Saved Offline • Pending Sync`** status badge, and **MeitY Bhashini (`EN | हिन्दी | मराठी`)** multilingual switcher.

---

## 5. System Architecture

```mermaid
flowchart TB
    subgraph Client["1. Client Layer (Mobile-First PWA · Vercel)"]
        UI["React 18 + Vite 6 + Tailwind CSS"]
        PWA["Workbox Service Worker + IndexedDB Draft Store"]
        PROCTOR["TensorFlow.js COCO-SSD + Exam Guardrails"]
        SOCIAL["HTML5 Canvas 1080x1080 Poster + Social Hub"]
    end

    subgraph Security["2. Security & Persistence Layer (Cloud Supabase)"]
        AUTH["Supabase Auth (Email + Google OAuth)"]
        RLS["PostgreSQL + Row-Level Security (23 Migrations)"]
        STORAGE["Private Storage Buckets (Resumes, Submissions, Docs)"]
        LOGS["Immutable Shortlist Snapshots & identity_access_logs"]
    end

    subgraph Eval["3. Evaluation, Proof & Inclusion Layer"]
        NODE["Node Evaluation Engine (server/ai-evaluation-server.mjs)"]
        PARSERS["File Parsers (.py, .js, .pdf, .zip, .docx, .ipynb) + SSRF Guard"]
        RP4["Rings RP-4 Chained SHA-256 Ledger (Zero PII)"]
        BHASHINI["MeitY Bhashini Translation (EN / HI / MR)"]
    end

    UI <--> AUTH
    UI <--> RLS
    UI <--> STORAGE
    UI --> PWA
    UI --> PROCTOR
    UI --> SOCIAL
    UI <--> NODE
    NODE --> PARSERS
    NODE --> RLS
    RLS --> LOGS
    UI --> RP4
    UI --> BHASHINI
```

---

## 6. Judge Access & Live Demo Credentials

### Option A — Instant Zero-Login Routes
- **Landing & 10-Second Interactive Demo:** https://meritiq.vercel.app
- **FH-4 Blind Comparison, Code Evidence & 0.98 Bias Audit:** https://meritiq.vercel.app/demo
- **Blind Human Review Queue (`9D40` Contradiction Adjudication):** https://meritiq.vercel.app/reviewer

### Option B — Full Cloud Supabase Workspaces
Click **Demo Credentials** directly on the homepage hero for one-click sign-in, or log in at https://meritiq.vercel.app/login:

| Role | Email | Password | Pre-Seeded Workspace |
| :--- | :--- | :--- | :--- |
| **Company Recruiter** | `company@meritiq.demo` | `MeritIQ2026!` | *Kestrel Systems* — Campaigns, Social Hub, Blind Review, Rankings, Shortlist Lock & Fairness Audit |
| **Applicant Candidate** | `applicant@meritiq.demo` | `MeritIQ2026!` | *Aarav Sharma* — Blind ID `MI-49E5F7C8`, Assignment Workspace, Offline Autosave, `EN/HI/MR` & Assessments |

---

## 7. Repository Structure

```text
MERIT-IQ-main/
├── public/
│   ├── favicon.svg                      # Redesigned obsidian + silver + lime MeritIQ emblem
│   └── assets/                          # Preloaded WebP editorial visuals & ambient backdrop
├── server/                              # Trusted Node.js evaluation & security engines
│   ├── ai-evaluation-server.mjs         # Server-side AI rubric evaluator & Bhashini proxy
│   ├── evaluatorCore.mjs                # Rubric scoring & submission-grounded question builder
│   ├── submissionParsers.mjs            # Safe .pdf/.zip/.docx/.ipynb/code parser + SSRF guard
│   ├── rankingEngine.mjs                # 100%-sum 5-factor weighted ranking & tie-breakers
│   ├── shortlistEngine.mjs              # Immutable shortlist snapshots & threshold checks
│   ├── identityRevealSecurity.mjs       # Post-lock reveal enforcement & append-only audit logs
│   ├── interviewLogic.mjs               # Interview scheduling, slot conflict & feedback rules
│   ├── decisionClosureLogic.mjs         # Final hiring decisions, offers & campaign closure
│   ├── analyticsEngine.mjs              # Zero-PII recruitment funnel & CSV/Markdown export
│   ├── local-db-server.mjs              # Optional offline SQLite fallback server for local dev
│   └── *.test.mjs                       # 32 automated security, ranking & evaluation unit tests
├── src/
│   ├── components/
│   │   ├── analytics/                   # Recruitment charts + FairnessBiasAuditTab (0.98 DIR + RP-4)
│   │   ├── applicant/                   # Profile, skills, projects, resume uploader & Bitmoji creator
│   │   ├── applications/                # Blind applicant & company application queues
│   │   ├── assessments/                 # 6-format RichQuizSection, ExamProctorBar (TF.js) & OA views
│   │   ├── auth/                        # ProtectedRoute, RoleGuard & GoogleAuthButton
│   │   ├── campaigns/                   # 7-step CampaignWizard, SocialSyndicationPanel & SocialDispatchModal
│   │   ├── company/                     # Company onboarding, profile, verification & navigation
│   │   ├── evaluations/                 # Evaluation workspace & line-cited CodeEvidenceDrawer
│   │   ├── modals/                      # Role selection, DemoCredentialsModal & legal docs
│   │   ├── navbar/                      # Liquid-glass monochrome floating navigation bar
│   │   ├── rankings/                    # Configurable 100%-sum weighted ranking dashboard
│   │   ├── shortlist/                   # Blind shortlist locking & audited reveal workspace
│   │   └── ui/                          # MeritIQLogo, RP4ReceiptPill, OfflineSyncBadge, LanguageSwitcher
│   ├── data/                            # FH-4 synthetic cohort (judgeDemoData.ts) & UI copy
│   ├── hooks/                           # useAuth, useNetworkQuality (2G/3G), profile hooks
│   ├── pages/                           # All public, auth, applicant, company & /jobs/:campaignId routes
│   ├── sections/                        # Landing hero, 10s interactive demo & 4-stage pipeline
│   ├── services/                        # Supabase adapters, RP-4 ledger, social syndication & Bhashini
│   ├── types/                           # Strict TypeScript domain definitions
│   └── utils/                           # IndexedDB offlineDraftStore, generators & validators
├── supabase/
│   ├── README.md                        # Step-by-step Cloud Supabase & 23-migration setup guide
│   └── migrations/                      # 001 through 023 idempotent SQL + RLS migrations
├── .env.example                         # Safe frontend environment variable template (no secrets)
├── vercel.json                          # SPA rewrites & HTTP security headers
└── vite.config.ts                       # Vite 6 + vite-plugin-pwa (Workbox) + manual chunking
```

---

## 8. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & PWA** | React 18.3, TypeScript 5.6, Vite 6.0, Tailwind CSS 3.4, Framer Motion 11, React Hook Form + Zod, `vite-plugin-pwa` (Workbox), IndexedDB / `localStorage`, HTML5 Canvas |
| **Backend & Security** | Supabase (`@supabase/supabase-js`), PostgreSQL with Row-Level Security (`23` migrations), Email + Google OAuth, Private Storage Buckets, Node.js Evaluation Server (`server/`) |
| **Proctoring, AI & Inclusion** | TensorFlow.js (`@tensorflow/tfjs` + `@tensorflow-models/coco-ssd`), Groq / Gemini Flash (server-side only), MeitY Bhashini (`EN / हिन्दी / मराठी` translation) |
| **Proof & Distribution** | Rings RP-4 (Web Crypto SHA-256 hash chain, zero PII), Multi-Platform Social Syndication (LinkedIn, X, WhatsApp, Telegram, Instagram + Webhook support) |
| **Deployment** | Vercel (Frontend SPA + PWA) & Cloud Supabase (Database, Auth, Storage) |

---

## 9. Local Development & Database Setup

### Prerequisites
- **Node.js 20+** and **npm 10+**
- A **Supabase** project (or use the built-in local SQLite dev server via `npm run db-server`)

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/Aditik1107/hack.git
cd hack

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local
# Never place service_role, database passwords, or AI provider keys in VITE_* variables.

# 4. Run frontend dev server
npm run dev

# 5. (Optional) Run the server-side AI evaluation & Bhashini proxy
npm run ai-server
```

### Database Migrations
Run migrations `001` through `023` in numeric order inside the **Supabase SQL Editor** (detailed verification queries and OAuth redirect URL instructions are in [supabase/README.md](supabase/README.md)).

### Deploying to Vercel
1. Connect this repository to **Vercel** (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Project Settings.
3. Configure **Supabase → Authentication → URL Configuration** with `https://meritiq.vercel.app` as Site URL and `https://meritiq.vercel.app/**` in Redirect URLs.
4. `vercel.json` is preconfigured with SPA rewrites (`/(.*) -> /index.html`) and strict HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## 10. Testing & Verification

Run the full frontend typecheck, production PWA build, and backend security/engine test suite:

```bash
npm run typecheck
npm run build
node --test server/*.test.mjs
```

### Verified Test Coverage (`32 / 32` Passing)
- **Blind Shield & Identity Reveal Security (`identityRevealSecurity.test.mjs`)**: Verifies 403 denial before shortlist lock, non-shortlisted denial, cross-company isolation, private resume blocking, and append-only audit logs.
- **Weighted Ranking & Shortlisting (`rankingEngine.test.mjs`, `shortlistEngine.test.mjs`)**: Validates 100%-sum weights, missing-data normalization without zero-penalizing, deterministic tie-breakers, and zero-PII shortlist snapshots.
- **Evaluation, File Parsing & SSRF Defense (`evaluatorCore.test.mjs`)**: Tests `.pdf`/`.zip`/`.docx`/`.ipynb`/code extraction, 10 submission-grounded questions, and blocking of localhost/private-IP URLs.
- **Interviews, Decisions & Zero-PII Analytics (`interviewLogic.test.mjs`, `decisionClosureLogic.test.mjs`, `analyticsEngine.test.mjs`)**: Confirms slot conflict guards, shortlist-only decision rules, non-PII funnel deduplication, and CSV formula escaping.

---

<div align="center">

Built with conviction for **GDG DIT × Incursion 2027 (`FH-4: Proof Over Pedigree`)** by **Team Ukadiche_Modak.py**.  
*Real work speaks first. Identities unlock only after humans lock the shortlist.*

</div>
