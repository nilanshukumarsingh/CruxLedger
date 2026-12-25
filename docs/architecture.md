# CruxLedger Architecture

## High-Level Flow

```text
Client (React + Vite)
  ├── LandingPage (/) — includes client-side interactive REL-1042 frontier preview
  ├── Auth pages (/login, /register)
  └── Protected workspace views (/dashboard, /services, /releases/:id, /releases/:id/recovery)
          │
          ▼  REST API (/api/*)
Server (Express + Node.js)
  ├── Middleware: Helmet, CORS, CookieParser, RateLimit, requireAuth, requireWorkspaceMember
  ├── Validators: Zod schemas (enums, ObjectIds, versions, dependency lists)
  ├── Controllers: Thin HTTP layer mapping validated requests to services/models
  ├── Services:
  │     ├── reversibilityEngine.js  (PURE, deterministic DAG + frontier + recovery plan)
  │     ├── analysisService.js      (Persists computed analysis & syncs Release status)
  │     └── auditService.js         (Records append-only AuditEvent entries)
  └── Models (Mongoose / MongoDB):
        User, Workspace, Service, Release, ReleaseStep, Evidence, AuditEvent
```

## Isolation of Business Logic

`server/src/services/reversibilityEngine.js` has **zero database or HTTP imports**. It accepts plain step and evidence arrays and returns:

- Topological ordering (Kahn's algorithm, position-stable tie-breaker)
- Graph validation errors (`SELF_DEPENDENCY`, `INVALID_DEPENDENCY`, `DEPENDENCY_CYCLE`)
- `rollbackFrontierStepId`, `criticalCruxStepId`, `recoveryMode`, `verdict`, `evidenceCoverage`, `warnings`
- Per-step zone classification (`BEFORE_FRONTIER`, `CRITICAL_CRUX`, `AFTER_FRONTIER`)
- Ancestor constraint propagation across DAG edges
- Deterministic `beforeFrontier` / `afterFrontier` recovery plan without inventing shell commands
