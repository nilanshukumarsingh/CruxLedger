import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, RotateCcw, Menu, X, Plus, Minus } from 'lucide-react';
import { BrandLogo, LogoMark } from '../components/Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';

const INITIAL_DEMO_STEPS = [
  { pos: 1, title: 'Deploy API v2.8.0', domain: 'APP', reversibility: 'REVERSIBLE', compatible: true, evidenceRequired: true, hasEvidence: true },
  { pos: 2, title: 'Add nullable price_snapshot', domain: 'DB', reversibility: 'REVERSIBLE', compatible: true, evidenceRequired: true, hasEvidence: true },
  { pos: 3, title: 'Backfill historical snapshots', domain: 'DATA', reversibility: 'COMPENSATABLE', compatible: true, evidenceRequired: true, hasEvidence: true },
  { pos: 4, title: 'Enable dual writes', domain: 'APP', reversibility: 'REVERSIBLE', compatible: true, evidenceRequired: true, hasEvidence: true },
  { pos: 5, title: 'Switch reads to snapshot', domain: 'CFG', reversibility: 'REVERSIBLE', compatible: true, evidenceRequired: false, hasEvidence: false },
  { pos: 6, title: 'Drop legacy price column', domain: 'DB', reversibility: 'FORWARD_ONLY', compatible: false, evidenceRequired: true, hasEvidence: false },
  { pos: 7, title: 'Activate billing webhook v2', domain: 'EXT', reversibility: 'IRREVERSIBLE', compatible: false, evidenceRequired: true, hasEvidence: false },
];

const SCENARIOS = [
  {
    id: 'db',
    tab: '01 / DB Migration',
    key: 'REL-1042',
    service: 'checkout-api',
    transition: 'v2.7.4 → v2.8.0',
    verdict: 'BLOCKED',
    frontier: 'Step 05',
    mode: 'FIX FORWARD',
    coverage: '67%',
    summary:
      'Additive schema expansion and dual-writes preserve rollback safety. Once the legacy column is dropped in Step 06, redeploying v2.7.4 fails against the missing contract.',
    steps: [
      { n: '01', label: 'Deploy backward-compatible v2.8.0', cls: 'REV', note: 'Safe binary revert' },
      { n: '02', label: 'Add nullable price_snapshot field', cls: 'REV', note: 'Ignored by v2.7.4' },
      { n: '03', label: 'Backfill 18 months of order snapshots', cls: 'CMP', note: 'Recompute from history' },
      { n: '04', label: 'Enable dual writes on checkout path', cls: 'REV', note: 'Feature-flag revert' },
      { n: '05', label: 'Switch reads to price_snapshot', cls: 'REV', note: 'Last safe rollback point' },
      { n: '06', label: 'Drop legacy pricing column', cls: 'FWD', note: 'Breaks v2.7.4 contract', crux: true },
      { n: '07', label: 'Emit billing webhook v2 payloads', cls: 'IRR', note: 'External financial effect' },
    ],
  },
  {
    id: 'queue',
    tab: '02 / Queue Cutover',
    key: 'REL-1034',
    service: 'notification-worker',
    transition: 'v3.2.0 → v3.3.0',
    verdict: 'BLOCKED',
    frontier: 'Step 01',
    mode: 'UNKNOWN',
    coverage: '0%',
    summary:
      'Dual-format consumers are reversible, but nobody verified whether dead-letter retries survive the envelope purge. CruxLedger marks UNKNOWN as unsafe and blocks readiness.',
    steps: [
      { n: '01', label: 'Deploy dual-format RabbitMQ consumer', cls: 'REV', note: 'Last safe rollback point' },
      { n: '02', label: 'Purge legacy DLQ retry backlog', cls: 'UNK', note: 'Unverified replay semantics', crux: true },
    ],
  },
  {
    id: 'keys',
    tab: '03 / Key Rotation',
    key: 'REL-1039',
    service: 'identity-service',
    transition: 'v1.14.2 → v1.14.3',
    verdict: 'READY',
    frontier: 'Step 02',
    mode: 'ROLLBACK',
    coverage: '100%',
    summary:
      'Publishing a secondary JWKS public key alongside the active key ensures both old and new instances verify active tokens. Every transition is reversible and evidenced.',
    steps: [
      { n: '01', label: 'Publish secondary public key to JWKS', cls: 'REV', note: 'Verified by suite #912' },
      { n: '02', label: 'Deploy identity-service v1.14.3', cls: 'REV', note: 'Full rollback safe' },
    ],
  },
];

const TAXONOMY = [
  {
    cls: 'REVERSIBLE',
    code: 'REV',
    tone: 'text-lime border-lime/30 bg-lime/5',
    meaning: 'Defined reverse action restores prior state without material loss.',
    example: 'Container redeploy, additive nullable column, feature flag toggle.',
    effect: 'Preserves rollback frontier',
  },
  {
    cls: 'COMPENSATABLE',
    code: 'CMP',
    tone: 'text-amber border-amber/30 bg-amber/5',
    meaning: 'Exact undo is impossible, but a compensating operation restores acceptable business behavior.',
    example: 'Order price backfill, ledger reconciliation job.',
    effect: 'May shift mode to COMPENSATE',
  },
  {
    cls: 'FORWARD_ONLY',
    code: 'FWD',
    tone: 'text-amber border-amber/40 bg-amber/10',
    meaning: 'Recovery requires another forward migration or patch rather than reverting.',
    example: 'Dropping legacy column, destructive index rename.',
    effect: 'Ends rollback frontier',
  },
  {
    cls: 'IRREVERSIBLE',
    code: 'IRR',
    tone: 'text-vermilion border-vermilion/30 bg-vermilion/5',
    meaning: 'Prior state or external effect cannot reasonably be restored.',
    example: 'External billing webhook, customer email blast, purged queue.',
    effect: 'Forces FIX_FORWARD mode',
  },
  {
    cls: 'UNKNOWN',
    code: 'UNK',
    tone: 'text-vermilion border-vermilion/50 bg-vermilion/10',
    meaning: 'Recoverability has not been established by the engineering team.',
    example: 'Unreviewed DLQ purge, opaque third-party API mutation.',
    effect: 'Always BLOCKED as unsafe',
  },
];

const FAQS = [
  {
    q: 'Why not just use Argo Rollouts or Kubernetes rollback?',
    a: 'Argo Rollouts excels at shifting traffic between pod versions when error rates spike. It cannot know whether step 6 already dropped the column or mutated data that the previous pod version depends on. CruxLedger models semantic reversibility across app, schema, data, config, queues, and external effects before traffic moves.',
  },
  {
    q: 'Why is there no AI / LLM risk score in the engine?',
    a: 'Release safety gates must be reproducible, auditable, and explainable. An LLM guessing “72% risk” hides the exact reason a release is unsafe. CruxLedger uses a pure deterministic DAG engine: identical inputs always produce the exact same rollback frontier, critical crux, recovery mode, and diagnostic warnings.',
  },
  {
    q: 'What happens if someone creates a dependency cycle?',
    a: 'The engine validates the graph using Kahn’s topological sort before analysis and on every step create/update. Self-dependencies, cross-release references, and cycles are rejected with HTTP 400 and never silently ignored.',
  },
  {
    q: 'What happens if required evidence is deleted right before deploy?',
    a: 'Deleting any evidence artifact triggers an immediate server-side recalculation, flips the persisted release verdict from READY back to BLOCKED, updates evidence coverage %, and records an append-only audit event with before/after metadata.',
  },
  {
    q: 'Does CruxLedger execute deployments itself?',
    a: 'No. CruxLedger is an engineering planning and verification ledger that sits between understanding your change (PR review / CodeZero) and executing it (CI/CD / Argo / Kubernetes).',
  },
];

function computeDemoAnalysis(steps) {
  let frontier = null;
  let crux = null;
  let mode = 'ROLLBACK';
  let hasUnknown = false;
  let crossed = false;
  let reqCount = 0;
  let verifiedCount = 0;

  for (const s of steps) {
    if (s.evidenceRequired) {
      reqCount += 1;
      if (s.hasEvidence) verifiedCount += 1;
    }
    if (s.reversibility === 'UNKNOWN') {
      hasUnknown = true;
      if (!crux) {
        crux = s;
        mode = 'UNKNOWN';
      }
      crossed = true;
      continue;
    }
    if (!crossed && (!s.compatible || s.reversibility === 'IRREVERSIBLE' || s.reversibility === 'FORWARD_ONLY')) {
      crux = s;
      crossed = true;
      mode = s.reversibility === 'COMPENSATABLE' && !s.compatible ? 'COMPENSATE' : 'FIX_FORWARD';
      continue;
    }
    if (!crossed) frontier = s;
  }

  const coverage = reqCount === 0 ? 100 : Math.round((verifiedCount / reqCount) * 100);
  const verdict = hasUnknown || verifiedCount < reqCount ? 'BLOCKED' : 'READY';
  return { frontier, crux, mode, coverage, verdict };
}

function InteractiveLedgerSheet() {
  const [step4Unknown, setStep4Unknown] = useState(false);
  const [step6Compatible, setStep6Compatible] = useState(false);
  const [step6Evidence, setStep6Evidence] = useState(false);
  const [step7Evidence, setStep7Evidence] = useState(false);

  const isDirty = step4Unknown || step6Compatible || step6Evidence || step7Evidence;

  const steps = useMemo(
    () =>
      INITIAL_DEMO_STEPS.map((s) => {
        if (s.pos === 4 && step4Unknown) return { ...s, reversibility: 'UNKNOWN' };
        if (s.pos === 6) {
          return {
            ...s,
            compatible: step6Compatible,
            reversibility: step6Compatible ? 'COMPENSATABLE' : 'FORWARD_ONLY',
            hasEvidence: step6Evidence,
          };
        }
        if (s.pos === 7) return { ...s, hasEvidence: step7Evidence };
        return s;
      }),
    [step4Unknown, step6Compatible, step6Evidence, step7Evidence]
  );

  const result = useMemo(() => computeDemoAnalysis(steps), [steps]);

  const reset = () => {
    setStep4Unknown(false);
    setStep6Compatible(false);
    setStep6Evidence(false);
    setStep7Evidence(false);
  };

  return (
    <div className="bg-charcoal border border-bone/25 panel-bevel animate-panel-in">
      <div className="px-4 py-3 border-b border-bone/20 flex items-center justify-between gap-3 bg-surface/65">
        <div className="font-mono text-[11px] text-bone flex items-center gap-2.5 min-w-0">
          <span className="font-semibold tracking-wide">SHEET REL-1042</span>
          <span className="text-border">/</span>
          <span className="text-steel truncate">checkout-api · v2.7.4 → v2.8.0</span>
        </div>
        <span
          className={`shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] px-2 py-0.5 border ${
            result.verdict === 'READY'
              ? 'border-lime text-lime bg-lime/5'
              : 'border-vermilion text-vermilion bg-vermilion/5'
          }`}
        >
          {result.verdict}
        </span>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border border-b border-border text-[11px] font-mono">
        <div className="px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-steel">Rollback Safe</div>
          <div className="text-sm font-semibold text-lime tabular-nums mt-0.5">
            {result.frontier ? `Through #0${result.frontier.pos}` : 'None'}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-steel">Recovery Mode</div>
          <div
            className={`text-sm font-semibold mt-0.5 ${
              result.mode === 'ROLLBACK' ? 'text-lime' : result.mode === 'COMPENSATE' ? 'text-amber' : 'text-vermilion'
            }`}
          >
            {result.mode.replace('_', ' ')}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-steel">Evidence</div>
          <div className={`text-sm font-semibold tabular-nums mt-0.5 ${result.coverage === 100 ? 'text-lime' : 'text-amber'}`}>
            {result.coverage}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[36px_1fr_auto] items-center px-3.5 py-1.5 border-b border-border text-[9px] font-mono uppercase tracking-[0.16em] text-steel bg-surface/35">
        <span>No.</span>
        <span>State Transition</span>
        <span>Class / Proof</span>
      </div>

      <div className="divide-y divide-border/80">
        {steps.map((step) => {
          const isCrux = result.crux?.pos === step.pos;
          const isAfter = result.crux ? step.pos >= result.crux.pos : false;
          const revShort =
            step.reversibility === 'REVERSIBLE'
              ? 'REV'
              : step.reversibility === 'COMPENSATABLE'
                ? 'CMP'
                : step.reversibility === 'FORWARD_ONLY'
                  ? 'FWD'
                  : step.reversibility === 'IRREVERSIBLE'
                    ? 'IRR'
                    : 'UNK';
          const revColor =
            step.reversibility === 'REVERSIBLE'
              ? 'text-lime'
              : step.reversibility === 'COMPENSATABLE' || step.reversibility === 'FORWARD_ONLY'
                ? 'text-amber'
                : 'text-vermilion';

          return (
            <React.Fragment key={step.pos}>
              {isCrux && (
                <div
                  className="bg-vermilion text-charcoal px-3.5 py-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] font-semibold"
                  role="separator"
                  aria-label="Rollback frontier line"
                >
                  <span>◆ Point of no return · Rollback frontier</span>
                  <span>Before #0{step.pos}</span>
                </div>
              )}
              <div
                className={`grid grid-cols-[36px_1fr_auto] items-center gap-2 px-3.5 py-2.5 text-xs transition-colors ${
                  isCrux ? 'bg-vermilion/[0.06]' : isAfter ? 'bg-surface/40 text-steel' : 'bg-charcoal text-bone'
                }`}
              >
                <span className={`font-mono text-[11px] tabular-nums ${isCrux ? 'text-vermilion font-semibold' : 'text-steel'}`}>
                  0{step.pos}
                </span>
                <div className="min-w-0">
                  <div className={`font-medium truncate ${isAfter && !isCrux ? 'text-bone/75' : 'text-bone'}`}>
                    {step.title}
                  </div>
                  <div className="font-mono text-[10px] text-steel flex items-center gap-2">
                    <span>{step.domain}</span>
                    {!step.compatible && <span className="text-vermilion">· breaks old ver</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] shrink-0">
                  {step.evidenceRequired && !step.hasEvidence && (
                    <span className="text-vermilion underline decoration-dotted underline-offset-2">no proof</span>
                  )}
                  <span className={`font-semibold tracking-wider w-8 text-right ${revColor}`}>{revShort}</span>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      <div className="px-3.5 py-3 border-t border-bone/20 bg-surface/65">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-steel">
            Interactive specimen — flip constraints
          </span>
          {isDirty && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-steel hover:text-bone transition"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setStep4Unknown((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step4Unknown ? 'border-vermilion bg-vermilion/10 text-vermilion font-medium' : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#04 Unknown</span>
            <span className="text-[10px]">{step4Unknown ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep6Compatible((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step6Compatible ? 'border-lime bg-lime/10 text-lime font-medium' : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#06 Compatible</span>
            <span className="text-[10px]">{step6Compatible ? 'YES' : 'NO'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep6Evidence((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step6Evidence ? 'border-lime bg-lime/10 text-lime font-medium' : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#06 Proof</span>
            <span className="text-[10px]">{step6Evidence ? '✓' : '—'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep7Evidence((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step7Evidence ? 'border-lime bg-lime/10 text-lime font-medium' : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#07 Proof</span>
            <span className="text-[10px]">{step7Evidence ? '✓' : '—'}</span>
          </button>
        </div>

        {result.verdict === 'READY' && (
          <div className="mt-2.5 flex items-center gap-2 px-2.5 py-1.5 border border-lime bg-lime/10 font-mono text-[11px] text-lime">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>READY — Rollback safe through Step 0{result.frontier?.pos || 0}.</span>
          </div>
        )}
      </div>
    </div>
  );
}

const SPECS = [
  {
    idx: '01',
    name: 'Rollback Frontier',
    output: 'rollbackFrontierStepId',
    desc: 'The exact final step after which redeploying the previous application binary still restores safe behavior with no data repair.',
  },
  {
    idx: '02',
    name: 'Critical Crux',
    output: 'criticalCruxStepId',
    desc: 'The earliest transition that breaks old-version compatibility or permanently destroys an existing recovery path.',
  },
  {
    idx: '03',
    name: 'Recovery Mode',
    output: 'ROLLBACK | COMPENSATE | FIX_FORWARD | UNKNOWN',
    desc: 'Explicitly classifies what remains possible after crossing the frontier. Unknown states are always treated as unsafe.',
  },
  {
    idx: '04',
    name: 'Evidence Gate',
    output: 'evidenceCoverage (0–100%)',
    desc: 'Refuses to mark a release READY when required verification artifacts are missing. Deleting evidence immediately flips the verdict.',
  },
];

const COMPARISONS = [
  { tool: 'Argo Rollouts', focus: 'Runtime canary / blue-green promotion', diff: 'Models semantic reversibility across DB, data, code, and external webhooks before rollout.' },
  { tool: 'Flyway / Atlas', focus: 'Database schema migrations', diff: 'Treats schema migrations as one node inside a cross-layer release graph.' },
  { tool: 'Preflite', focus: 'Pre-deployment readiness checklists', diff: 'Computes an ordered rollback frontier from state transitions and DAG dependencies.' },
  { tool: 'deploy-risk', focus: 'Diff-based PR risk scoring', diff: 'Reasons about recovery semantics and ordering instead of opaque point scores.' },
  { tool: 'incident.io', focus: 'Post-incident investigation', diff: 'Establishes the point of no return before deployment begins.' },
];

export function LandingPage() {
  const { user } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState('db');
  const [openFaq, setOpenFaq] = useState(0);

  const activeScenario = SCENARIOS.find((s) => s.id === activeScenarioId) || SCENARIOS[0];

  const navLinks = [
    { href: '#specification', label: 'Spec' },
    { href: '#scenarios', label: 'Scenarios' },
    { href: '#taxonomy', label: 'Taxonomy' },
    { href: '#algorithm', label: 'Algorithm' },
    { href: '#compare', label: 'Compare' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-screen bg-graphite text-bone">
      {/* Refined Two-Tone Swiss Navbar */}
      <header className="sticky top-0 z-40 bg-graphite/95 backdrop-blur-md border-b border-bone/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <Link to="/" className="hover:opacity-85 transition shrink-0">
              <BrandLogo size="md" />
            </Link>
            <div className="hidden xl:flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-steel border-l border-border pl-5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-lime" aria-hidden="true" />
              <span>Deterministic Release Ledger · v1.0</span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1 border border-border bg-charcoal/80 px-1.5 py-1">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-steel hover:text-bone hover:bg-surface transition"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-bone text-charcoal font-mono text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-lime transition"
              >
                Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 border border-border bg-charcoal font-mono text-[11px] uppercase tracking-[0.12em] text-bone hover:border-bone transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-lime text-charcoal font-mono text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-lime-dim transition"
                >
                  Open Ledger <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            className="lg:hidden p-2 border border-border bg-charcoal text-bone hover:border-bone transition"
            aria-label="Toggle menu"
          >
            {navOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {navOpen && (
          <div className="lg:hidden border-t border-border bg-charcoal px-4 py-4 space-y-2 animate-panel-in">
            <div className="grid grid-cols-2 gap-1.5 pb-3 border-b border-border">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setNavOpen(false)}
                  className="px-3 py-2 border border-border font-mono text-xs uppercase tracking-wider text-bone hover:bg-surface"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <Link
                to="/login"
                onClick={() => setNavOpen(false)}
                className="flex-1 text-center px-4 py-2.5 border border-border font-mono text-xs uppercase tracking-wider text-bone"
              >
                Sign in
              </Link>
              <Link
                to={user ? '/dashboard' : '/register'}
                onClick={() => setNavOpen(false)}
                className="flex-1 text-center px-4 py-2.5 bg-lime text-charcoal font-mono text-xs uppercase tracking-wider font-medium"
              >
                {user ? 'Dashboard' : 'Open Ledger'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Split */}
      <section className="border-b border-bone/15 bg-hero-glow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 lg:pt-4 space-y-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-vermilion flex items-center gap-2.5">
                <span className="inline-block w-6 h-[1px] bg-vermilion" aria-hidden="true" />
                <span>Pre-release safety instrument</span>
              </div>

              <h1 className="font-serif text-5xl sm:text-6xl lg:text-[72px] leading-[0.96] tracking-[-0.02em] text-bone">
                Know exactly when a release stops being{' '}
                <em className="italic text-vermilion font-normal">reversible.</em>
              </h1>

              <p className="text-[16px] text-steel leading-relaxed max-w-lg">
                CI proves tests passed. Telemetry proves latency rose. Neither tells you the exact deployment
                step after which rolling back to the previous binary stops working. CruxLedger computes that
                boundary deterministically from your state-transition graph.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-lime text-charcoal font-mono text-xs font-medium uppercase tracking-[0.12em] hover:bg-lime-dim transition"
                >
                  {user ? 'Open workspace' : 'Create release ledger'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 border border-bone/35 bg-charcoal text-bone font-mono text-xs uppercase tracking-[0.12em] hover:border-bone transition"
                >
                  Inspect REL-1042
                </Link>
              </div>

              <div className="pt-6 border-t border-border grid grid-cols-3 gap-6 max-w-md font-mono">
                <div>
                  <div className="text-xs font-semibold text-bone">ZERO LLMs</div>
                  <div className="text-[11px] text-steel mt-0.5">Pure DAG engine</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-bone">KAHN SORT</div>
                  <div className="text-[11px] text-steel mt-0.5">Cycle-checked</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-bone">AUDITED</div>
                  <div className="text-[11px] text-steel mt-0.5">Before / after log</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <InteractiveLedgerSheet />
            </div>
          </div>
        </div>
      </section>

      {/* The Gap Strip */}
      <section className="border-b border-bone/15 bg-charcoal">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
          {[
            { num: 'A', label: 'CI Pipeline', quote: '“All tests passed.”', miss: 'Cannot detect whether step 6 destroys the data contract required by v2.7.4.' },
            { num: 'B', label: 'SQL Migration Linter', quote: '“Contains DROP COLUMN.”', miss: 'Ignores backfills, dual-write feature flags, queue envelopes, and billing webhooks.' },
            { num: 'C', label: 'Observability', quote: '“Checkout p99 spiked 4×.”', miss: 'Tells you something broke — never whether redeploying the prior build is safe.' },
          ].map((item) => (
            <div key={item.num} className="py-8 md:px-7 first:md:pl-0 last:md:pr-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel mb-2">
                ({item.num}) {item.label}
              </div>
              <div className="font-serif text-2xl text-bone">{item.quote}</div>
              <p className="text-xs text-steel leading-relaxed mt-2">{item.miss}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Specification Table (01–04) */}
      <section id="specification" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Specification</div>
            <h2 className="font-serif text-4xl leading-tight text-bone">
              Four deterministic outputs. No risk score theater.
            </h2>
            <p className="text-sm text-steel mt-4 leading-relaxed">
              Every verdict is reproducible from the exact same inputs: step recovery class, compatibility flag,
              dependency edges, and attached evidence.
            </p>
          </div>
          <div className="lg:col-span-8 border-t border-bone/20 divide-y divide-border">
            {SPECS.map((s) => (
              <div key={s.idx} className="py-6 grid sm:grid-cols-[40px_285px_1fr] gap-3 sm:gap-5 items-baseline">
                <span className="font-mono text-xs text-vermilion font-medium">{s.idx}</span>
                <div>
                  <div className="font-semibold text-bone">{s.name}</div>
                  <div className="font-mono text-[9.5px] text-steel mt-0.5 whitespace-nowrap">{s.output}</div>
                </div>
                <p className="text-sm text-steel leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* NEW: Interactive Real-World Release Scenarios */}
      <section id="scenarios" className="border-y border-bone/15 bg-charcoal py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Case studies</div>
              <h2 className="font-serif text-4xl text-bone">Three releases. Three distinct frontiers.</h2>
            </div>
            <div className="flex flex-wrap border border-border bg-graphite p-1 gap-1">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setActiveScenarioId(sc.id)}
                  className={`px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider transition ${
                    activeScenarioId === sc.id
                      ? 'bg-bone text-charcoal font-medium'
                      : 'text-steel hover:text-bone hover:bg-surface'
                  }`}
                >
                  {sc.tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 border border-bone/20 bg-graphite">
            <div className="lg:col-span-5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-border flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="font-mono text-xs font-semibold text-bone">
                    {activeScenario.key} · {activeScenario.service}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border font-semibold ${
                      activeScenario.verdict === 'READY'
                        ? 'border-lime text-lime bg-lime/5'
                        : 'border-vermilion text-vermilion bg-vermilion/5'
                    }`}
                  >
                    {activeScenario.verdict}
                  </span>
                </div>
                <div className="font-mono text-xs text-steel mb-3">{activeScenario.transition}</div>
                <p className="text-sm text-bone/90 leading-relaxed">{activeScenario.summary}</p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-border font-mono">
                <div>
                  <div className="text-[9px] uppercase tracking-[0.14em] text-steel">Frontier</div>
                  <div className="text-sm font-semibold text-lime mt-0.5">{activeScenario.frontier}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-[0.14em] text-steel">Mode</div>
                  <div className={`text-sm font-semibold mt-0.5 ${activeScenario.verdict === 'READY' ? 'text-lime' : 'text-vermilion'}`}>
                    {activeScenario.mode}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-[0.14em] text-steel">Proof</div>
                  <div className="text-sm font-semibold text-bone mt-0.5">{activeScenario.coverage}</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-charcoal divide-y divide-border">
              {activeScenario.steps.map((st) => (
                <React.Fragment key={st.n}>
                  {st.crux && (
                    <div className="bg-vermilion text-charcoal px-5 py-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] font-semibold">
                      <span>◆ Rollback frontier crossed</span>
                      <span>Before Step {st.n}</span>
                    </div>
                  )}
                  <div className={`px-5 py-3.5 grid grid-cols-[36px_1fr_auto] items-center gap-3 ${st.crux ? 'bg-vermilion/[0.05]' : ''}`}>
                    <span className={`font-mono text-xs tabular-nums ${st.crux ? 'text-vermilion font-semibold' : 'text-steel'}`}>
                      {st.n}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-bone">{st.label}</div>
                      <div className="font-mono text-[10px] text-steel">{st.note}</div>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-semibold px-2 py-0.5 border ${
                        st.cls === 'REV'
                          ? 'border-lime/30 text-lime bg-lime/5'
                          : st.cls === 'CMP' || st.cls === 'FWD'
                            ? 'border-amber/35 text-amber bg-amber/5'
                            : 'border-vermilion/40 text-vermilion bg-vermilion/5'
                      }`}
                    >
                      {st.cls}
                    </span>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* NEW: Reversibility Taxonomy Matrix */}
      <section id="taxonomy" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="mb-8">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Classification taxonomy</div>
          <h2 className="font-serif text-4xl text-bone">Five honest states of recovery.</h2>
        </div>

        <div className="overflow-x-auto border-t border-b border-bone/20">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-bone/15 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="py-3 pr-5">Class</th>
                <th className="py-3 px-5">Definition</th>
                <th className="py-3 px-5">Typical Example</th>
                <th className="py-3 pl-5">Engine Effect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {TAXONOMY.map((row) => (
                <tr key={row.cls} className="hover:bg-surface/60 transition">
                  <td className="py-4 pr-5 whitespace-nowrap">
                    <span className={`font-mono text-[10px] font-semibold px-2 py-0.5 border ${row.tone}`}>
                      {row.cls}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-bone max-w-sm">{row.meaning}</td>
                  <td className="py-4 px-5 text-steel text-xs font-mono">{row.example}</td>
                  <td className="py-4 pl-5 font-mono text-xs text-bone whitespace-nowrap">{row.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* NEW: Deterministic Algorithm Sheet */}
      <section id="algorithm" className="border-y border-bone/15 bg-surface/60 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vermilion">
              Pure engine · Zero side effects
            </div>
            <h2 className="font-serif text-4xl leading-tight text-bone">
              Auditable logic you can read in sixty seconds.
            </h2>
            <p className="text-sm text-steel leading-relaxed">
              The entire frontier computation lives in a single pure module (<code className="font-mono text-xs text-bone bg-charcoal px-1.5 py-0.5 border border-border">reversibilityEngine.js</code>)
              with zero database calls, zero HTTP dependencies, and zero probabilistic heuristics.
            </p>
            <ul className="space-y-2.5 font-mono text-xs text-bone pt-2">
              <li>01 — Rejects self-dependencies, cross-release links, and cycles</li>
              <li>02 — Propagates compromised ancestor constraints down the DAG</li>
              <li>03 — Treats UNKNOWN reversibility as strictly BLOCKED</li>
              <li>04 — Recalculates on every step, reorder, or evidence change</li>
            </ul>
          </div>

          <div className="lg:col-span-7 bg-charcoal border border-bone/25 panel-bevel overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-surface flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-steel">
              <span>server/src/services/reversibilityEngine.js</span>
              <span className="text-lime">deterministic</span>
            </div>
            <pre className="p-5 font-mono text-xs leading-relaxed text-bone overflow-x-auto">
{`analyzeRelease(steps, evidence):
  ordered = topologicalSortDAG(steps)   // Kahn's algorithm
  if ordered.hasCycle:
    return BLOCKED("DEPENDENCY_CYCLE")

  for step in ordered:
    if step.evidenceRequired && !hasEvidence(step):
      warnings.push("MISSING_EVIDENCE")

    if step.reversibility == "UNKNOWN":
      criticalCrux ??= step
      recoveryMode = "UNKNOWN"
      break

    if !step.oldVersionCompatible || step.reversibility in [FWD, IRR]:
      criticalCrux = step
      recoveryMode = step.reversibility == CMP ? "COMPENSATE" : "FIX_FORWARD"
      break

    rollbackFrontier = step             // still safe to revert binary

  verdict = hasUnknown || missingEvidence ? "BLOCKED" : "READY"
  return { verdict, rollbackFrontier, criticalCrux, recoveryMode, warnings }`}
            </pre>
          </div>
        </div>
      </section>

      {/* Position in Delivery Chain */}
      <section id="position" className="border-b border-bone/15 bg-charcoal py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-6">
            Position in the delivery chain
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-border divide-y sm:divide-y-0 sm:divide-x divide-border">
            {[
              { step: '01', tool: 'CodeZero / PR Review', role: 'Understand what changes', active: false },
              { step: '02', tool: 'CruxLedger', role: 'Verify whether you can undo it', active: true },
              { step: '03', tool: 'CI/CD · Argo · K8s', role: 'Execute the deployment', active: false },
              { step: '04', tool: 'Drasil · Shankh · Alerts', role: 'Observe and respond', active: false },
            ].map((node) => (
              <div key={node.step} className={`p-6 ${node.active ? 'bg-lime text-charcoal' : 'bg-charcoal text-bone'}`}>
                <div className={`font-mono text-[10px] tracking-[0.18em] uppercase ${node.active ? 'text-charcoal/70' : 'text-steel'}`}>
                  Step {node.step}{node.active ? ' · This instrument' : ''}
                </div>
                <div className={`font-mono text-sm font-semibold mt-3 ${node.active ? 'text-charcoal' : 'text-bone'}`}>
                  {node.tool}
                </div>
                <div className={`text-sm mt-1 ${node.active ? 'text-charcoal/85' : 'text-steel'}`}>{node.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Ledger */}
      <section id="compare" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="mb-8">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Adjacent tools</div>
          <h2 className="font-serif text-4xl text-bone">What CruxLedger replaces — and what it doesn’t.</h2>
        </div>

        <div className="overflow-x-auto border-t border-b border-bone/20">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-bone/15 font-mono text-[10px] uppercase tracking-[0.16em] text-steel">
                <th className="py-3 pr-6">Tool / Category</th>
                <th className="py-3 px-6">Primary Job</th>
                <th className="py-3 pl-6 text-vermilion">CruxLedger Difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {COMPARISONS.map((row) => (
                <tr key={row.tool} className="hover:bg-surface/60 transition">
                  <td className="py-4 pr-6 font-mono text-xs font-semibold text-bone whitespace-nowrap">{row.tool}</td>
                  <td className="py-4 px-6 text-steel">{row.focus}</td>
                  <td className="py-4 pl-6 text-bone">{row.diff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* NEW: Engineering FAQ Accordion */}
      <section id="faq" className="border-t border-bone/15 bg-charcoal py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Questions</div>
            <h2 className="font-serif text-4xl text-bone">Common engineering objections.</h2>
          </div>

          <div className="border-t border-bone/20 divide-y divide-border">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left hover:text-lime transition"
                    aria-expanded={isOpen}
                  >
                    <span className="font-medium text-base text-bone">{item.q}</span>
                    <span className="shrink-0 text-steel">
                      {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-steel leading-relaxed max-w-2xl">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Colophon Footer */}
      <footer className="border-t border-bone/20 bg-graphite">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <LogoMark className="w-9 h-9 shrink-0 mt-0.5" />
            <div>
              <div className="font-serif text-2xl text-bone">Stop guessing where rollback ends.</div>
              <div className="font-mono text-xs text-steel mt-1">
                Seeded demo: <span className="text-bone">demo@cruxledger.dev</span> · Workspace: Northstar Commerce
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-bone text-charcoal font-mono text-xs uppercase tracking-[0.12em] hover:bg-lime transition"
            >
              Open ledger <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <a
              href="https://github.com/nilanshukumarsingh/CruxLedger"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 border border-border font-mono text-xs uppercase tracking-[0.12em] text-steel hover:text-bone hover:border-bone transition"
            >
              GitHub
            </a>
          </div>
        </div>
        <div className="border-t border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-steel">
            <span>CruxLedger — Every release changes state.</span>
            <span>No LLMs · Deterministic core · MIT</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
