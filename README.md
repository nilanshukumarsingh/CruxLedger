# CruxLedger

> **Know exactly when a release stops being reversible.**

CruxLedger is a full-stack release-safety application that models a software deployment as a directed acyclic graph (DAG) of state-changing steps and deterministically computes the **rollback frontier** — the exact step after which redeploying the previous application version can no longer safely restore the prior state.

![CruxLedger Logo](docs/cruxledger-logo.svg)

---

## Problem

Modern releases rarely touch only application code. A single rollout can combine container deploys, nullable schema expansions, data backfills, dual writes, config flips, destructive column drops, and irreversible external billing webhooks.

CI tells you whether tests passed. Telemetry tells you whether error rates rose. Neither answers the harder operational question before rollout begins:

> **At which exact step does rollback to the previous version cease to be safe, and what recovery option remains after that point?**

## Solution

CruxLedger turns release reversibility from a vague checklist into an executable, deterministic model:

- Every release step declares its **domain**, **state effect**, **reversibility class**, **old-version compatibility**, **DAG dependencies**, **recovery actions**, and **required evidence**.
- A pure, deterministic engine validates the DAG (blocking cycles, self-dependencies, and cross-release links), sorts topologically, propagates ancestor recovery constraints, and outputs:
  - **Rollback Frontier** — the last step after which returning to the previous version remains valid.
  - **Critical Crux** — the earliest action that breaks compatibility or destroys a recovery path.
  - **Recovery Mode** — `ROLLBACK` | `COMPENSATE` | `FIX_FORWARD` | `UNKNOWN`.
  - **Evidence Coverage & Verdict** — `READY` or `BLOCKED`, with structured diagnostic warnings.
- Deleting or attaching required evidence, reordering steps, or toggling compatibility immediately recalculates and persists the analysis and appends an audit event.

## Why CruxLedger Is Different

| Product / Approach | Primary Focus | Where CruxLedger Differs |
| --- | --- | --- |
| Argo Rollouts | Canary/blue-green rollout and runtime promotion | Models semantic reversibility across DB, data, code, and external effects before deployment |
| Flyway / Atlas | Database migrations and SQL safety checks | Treats DB migration as one node in a cross-layer release graph |
| Preflite | Broad pre-deployment readiness checks | Derives an ordered rollback frontier from state transitions and dependencies |
| deploy-risk | Rule-based PR diff risk scoring | Reasons about recovery semantics and ordering rather than generic risk scores |
| incident.io | Incident investigation during/after failure | Pre-release recoverability planning and deterministic recovery plans |
| Backstage | Software catalog and ownership metadata | Per-release state-transition analysis |

## Demo

The landing page (`/`) includes an **interactive live frontier simulator** for `REL-1042` where you can toggle compatibility, evidence, and `UNKNOWN` states directly in the browser before signing in.

The screenshots below use synthetic records in an isolated local demo database.

**Landing page and frontier simulator**

![CruxLedger landing page and frontier simulator](docs/screenshots/cruxledger-landing.png)

**Release safety dashboard**

![CruxLedger dashboard showing ready and blocked releases](docs/screenshots/dashboard.png)

**Release timeline and rollback frontier**

![Release detail showing the rollback frontier, critical crux, and evidence](docs/screenshots/release-detail.png)

**Recovery plan**

![Recovery actions before and after the rollback frontier](docs/screenshots/recovery-plan.png)

After seeding locally (`npm run seed`), sign in with:

- **Email:** `demo@cruxledger.dev`
- **Password:** value of `DEMO_PASSWORD` (local dev default if unset: `CruxLedgerDemo2026!`)
- **Workspace:** `Northstar Commerce`
- **Seeded Releases:**
  - `REL-1042` (`checkout-api`) — `BLOCKED`, Rollback Frontier at **Step 5**, Critical Crux at **Step 6**, Irreversible Step 7, missing evidence on Steps 6 & 7.
  - `REL-1039` (`identity-service`) — `READY`, fully reversible & evidenced.
  - `REL-1034` (`notification-worker`) — `BLOCKED`, Step 2 marked `UNKNOWN`.

## Architecture

```text
React (Vite + Tailwind)
        │
        ▼  REST API (Axios + httpOnly JWT / Bearer fallback)
Express.js Server
 ├── Auth & Rate Limiting (bcrypt, JWT, Helmet, CORS)
 ├── Zod Request Validation
 ├── Workspace RBAC Middleware (server-side resolution)
 └── Deterministic Reversibility Engine (server/src/services/reversibilityEngine.js)
        │
        ▼
MongoDB (Mongoose)
```

See [docs/architecture.md](docs/architecture.md) for detailed module boundaries and data flow.

## Tech Stack

- **Frontend:** React 18, Vite 6, React Router 6, Axios, Tailwind CSS, Lucide Icons
- **Backend:** Node.js, Express 4, Mongoose 8, Zod, bcryptjs, jsonwebtoken, Helmet, CORS, express-rate-limit
- **Database:** MongoDB
- **Testing:** Vitest, Supertest

## Repository Structure

```text
cruxledger/
├── client/
│   ├── public/favicon.svg
│   └── src/
│       ├── api/              # Axios client & error helpers
│       ├── components/       # Logo, Badges, AppLayout, Modals
│       ├── hooks/            # Auth & workspace context
│       ├── pages/            # Landing, Login, Register, Dashboard, Services, ReleaseDetail, RecoveryPlan, Settings
│       └── utils/            # Formatters & domain enums
├── server/
│   ├── src/
│   │   ├── config/           # env & Mongo connection
│   │   ├── controllers/      # Express request handlers
│   │   ├── middleware/       # Auth, RBAC, Zod validation, error handler
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # REST API routers
│   │   ├── services/         # reversibilityEngine, analysisService, auditService
│   │   ├── validators/       # Zod schemas
│   │   └── utils/            # seed, errors, slug
│   └── tests/                # Unit & Supertest integration tests
├── docs/
│   ├── architecture.md
│   ├── CODE0_USAGE.md
│   └── cruxledger-logo.svg
├── .env.example
└── package.json
```

## API Overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register account and create initial workspace |
| `POST` | `/api/auth/login` | Authenticate user and issue JWT cookie + token |
| `POST` | `/api/auth/logout` | Clear auth cookie |
| `GET` | `/api/auth/me` | Current user & workspaces |
| `GET` | `/api/workspaces/:workspaceId/dashboard` | Live readiness metrics & recent releases |
| `GET/POST` | `/api/workspaces/:workspaceId/services` | List or create services |
| `GET/PATCH` | `/api/services/:serviceId` | View or update service |
| `GET/POST` | `/api/services/:serviceId/releases` | List or create releases |
| `GET/PATCH/DELETE` | `/api/releases/:releaseId` | View, update, or delete release |
| `POST` | `/api/releases/:releaseId/steps` | Add step (validates DAG & recalculates) |
| `PATCH/DELETE` | `/api/steps/:stepId` | Edit or delete step (recalculates) |
| `POST` | `/api/releases/:releaseId/steps/reorder` | Reorder steps deterministically |
| `POST` | `/api/steps/:stepId/evidence` | Attach evidence metadata (recalculates) |
| `DELETE` | `/api/evidence/:evidenceId` | Remove evidence metadata (recalculates) |
| `POST` | `/api/releases/:releaseId/analyze` | Force re-analysis & audit event |
| `GET` | `/api/releases/:releaseId/recovery-plan` | Deterministic before/after frontier recovery plan |
| `GET` | `/api/releases/:releaseId/audit` | Chronological audit events |
| `GET` | `/api/health` | API and MongoDB readiness (`200` when connected, `503` otherwise) |

Every workspace, service, release, step, and evidence endpoint verifies workspace membership server-side.

Check the local API and database connection at `http://localhost:5000/api/health`. The response includes `dbConnected`; authentication or connectivity failures return `503` with a safe `dbErrorCode` and never include the MongoDB URI.

## Installation & Run Locally

```bash
git clone https://github.com/nilanshukumarsingh/CruxLedger.git
cd CruxLedger
cp .env.example .env
npm run install:all
```

Ensure MongoDB is running locally (default `mongodb://127.0.0.1:27017/cruxledger`), then seed demo data:

```bash
npm run seed
```

Start both API (`http://localhost:5000`) and Vite client (`http://localhost:5173`):

```bash
npm run dev
```

## Run Tests

```bash
npm test
```

Latest local run verified: **2 test files passed, 20 tests passed** (6 deterministic engine unit tests + 14 Supertest API integration tests).

## Build for Production

```bash
npm run build
```

## Security Considerations

- Password hashing with `bcryptjs` (10 rounds); `passwordHash` excluded from queries and responses.
- JWT authentication delivered via `httpOnly` cookie (with `Authorization: Bearer` header fallback for API clients/SPAs across origins).
- Server-side workspace membership & role enforcement (`OWNER`, `EDITOR`, `VIEWER`) on every resource route — never trusts client-supplied `workspaceId`.
- `helmet`, CORS origin allowlist, `express-rate-limit` on auth endpoints, Zod request validation, and Mongo ObjectId validation.
- Secrets read strictly from environment variables (`.env` is gitignored).

## Known Limitations

- Reversibility classifications and compatibility flags are supplied by engineers (no automatic SQL/PR parser).
- Evidence entries store textual/URL metadata rather than binary artifact uploads.
- No GitHub, CI/CD, Kubernetes, Slack, or live cloud integrations in this MVP.
- The deterministic model does not guarantee safe production deployments; engineers remain responsible for validating recovery procedures.

## Code0 Development Experience

Real Code0 activities must be logged manually in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) as they are performed. Entries not yet performed are explicitly marked `TODO`.

## Future Roadmap

- GitHub PR import and migration diff analyzer proposing candidate steps (human-confirmed)
- Declarative release manifest format & CI status check gate
- Team approval workflows & policy rules
- Recovery rehearsal tracking and historical release analytics
- Optional read-only context integration with CodeZero / Vörr

## Commercial Hypothesis

Potential SaaS tiers (unvalidated product hypotheses):
- **Free:** 1 workspace, 3 members, 20 active release plans/month
- **Team:** Unlimited releases, 10 engineers, exports, approval workflows
- **Growth:** Multiple teams, policy rules, GitHub integration, SSO, audit history

## License

MIT
