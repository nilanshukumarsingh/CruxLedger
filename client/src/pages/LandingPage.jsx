import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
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
    <div className="bg-charcoal border border-bone/20 panel-bevel animate-panel-in">
      {/* Ledger Header Strip */}
      <div className="px-4 py-3 border-b border-bone/20 flex items-center justify-between gap-3 bg-surface/60">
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

      {/* Computed Output Strip */}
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
              result.mode === 'ROLLBACK'
                ? 'text-lime'
                : result.mode === 'COMPENSATE'
                  ? 'text-amber'
                  : 'text-vermilion'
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

      {/* Column Labels */}
      <div className="grid grid-cols-[36px_1fr_auto] items-center px-3.5 py-1.5 border-b border-border text-[9px] font-mono uppercase tracking-[0.16em] text-steel bg-surface/35">
        <span>No.</span>
        <span>State Transition</span>
        <span>Class / Proof</span>
      </div>

      {/* Ledger Rows */}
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
                  isCrux
                    ? 'bg-vermilion/[0.06]'
                    : isAfter
                      ? 'bg-surface/40 text-steel'
                      : 'bg-charcoal text-bone'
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

      {/* Inline Specimen Controls */}
      <div className="px-3.5 py-3 border-t border-bone/20 bg-surface/60">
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
              step4Unknown
                ? 'border-vermilion bg-vermilion/10 text-vermilion font-medium'
                : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#04 Unknown</span>
            <span className="text-[10px]">{step4Unknown ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep6Compatible((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step6Compatible
                ? 'border-lime bg-lime/10 text-lime font-medium'
                : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#06 Compatible</span>
            <span className="text-[10px]">{step6Compatible ? 'YES' : 'NO'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep6Evidence((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step6Evidence
                ? 'border-lime bg-lime/10 text-lime font-medium'
                : 'border-border bg-charcoal text-bone hover:border-bone/40'
            }`}
          >
            <span>#06 Proof</span>
            <span className="text-[10px]">{step6Evidence ? '✓' : '—'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStep7Evidence((v) => !v)}
            className={`px-2.5 py-1.5 border text-left transition flex items-center justify-between ${
              step7Evidence
                ? 'border-lime bg-lime/10 text-lime font-medium'
                : 'border-border bg-charcoal text-bone hover:border-bone/40'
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

  return (
    <div className="min-h-screen bg-graphite text-bone">
      {/* Top Edition Bar */}
      <header className="sticky top-0 z-40 bg-graphite/95 backdrop-blur-sm border-b border-bone/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="hover:opacity-80 transition">
              <BrandLogo />
            </Link>
            <span className="hidden lg:inline-block font-mono text-[10px] uppercase tracking-[0.18em] text-steel border-l border-border pl-6">
              Release Reversibility Ledger
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 font-mono text-[11px] uppercase tracking-[0.12em] text-steel">
            <a href="#specification" className="hover:text-bone transition">Spec</a>
            <a href="#position" className="hover:text-bone transition">Stack</a>
            <a href="#compare" className="hover:text-bone transition">Compare</a>
            <a href="#integrity" className="hover:text-bone transition">Integrity</a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-bone text-charcoal font-mono text-xs uppercase tracking-wider hover:bg-lime transition"
              >
                Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="font-mono text-xs uppercase tracking-wider text-steel hover:text-bone transition px-2 py-1.5"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-bone text-charcoal font-mono text-xs uppercase tracking-wider hover:bg-lime transition"
                >
                  Start <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Split — Editorial Typography + Interactive Ledger Sheet */}
      <section className="border-b border-bone/15 bg-hero-glow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 lg:pt-4 space-y-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-vermilion flex items-center gap-2.5">
                <span className="inline-block w-5 h-[1px] bg-vermilion" aria-hidden="true" />
                <span>Pre-release safety instrument</span>
              </div>

              <h1 className="font-serif text-5xl sm:text-6xl lg:text-[68px] leading-[0.98] tracking-[-0.02em] text-bone">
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
                  className="inline-flex items-center gap-2 px-5 py-3 bg-lime text-charcoal font-mono text-xs font-medium uppercase tracking-[0.12em] hover:bg-lime-dim transition"
                >
                  {user ? 'Open workspace' : 'Create release ledger'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-bone/30 bg-charcoal text-bone font-mono text-xs uppercase tracking-[0.12em] hover:border-bone transition"
                >
                  Inspect REL-1042
                </Link>
              </div>

              {/* Quiet Technical Facts */}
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

            {/* Right Interactive Ledger Specimen */}
            <div className="lg:col-span-6">
              <InteractiveLedgerSheet />
            </div>
          </div>
        </div>
      </section>

      {/* The Gap — 3-Column Hairline Statement */}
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

      {/* Where It Sits — Typographic Blueprint */}
      <section id="position" className="border-y border-bone/15 bg-charcoal py-16">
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
              <div
                key={node.step}
                className={`p-6 ${node.active ? 'bg-lime text-charcoal' : 'bg-charcoal text-bone'}`}
              >
                <div className={`font-mono text-[10px] tracking-[0.18em] uppercase ${node.active ? 'text-charcoal/70' : 'text-steel'}`}>
                  Step {node.step}{node.active ? ' · This instrument' : ''}
                </div>
                <div className={`font-mono text-sm font-semibold mt-3 ${node.active ? 'text-charcoal' : 'text-bone'}`}>
                  {node.tool}
                </div>
                <div className={`text-sm mt-1 ${node.active ? 'text-charcoal/85' : 'text-steel'}`}>
                  {node.role}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Ledger */}
      <section id="compare" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Adjacent tools</div>
            <h2 className="font-serif text-4xl text-bone">What CruxLedger replaces — and what it doesn’t.</h2>
          </div>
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

      {/* Engineering Integrity Colophon */}
      <section id="integrity" className="border-t border-bone/15 bg-surface/50 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel mb-2">Integrity</div>
            <h2 className="font-serif text-3xl text-bone">Built like a real operations tool, not a mockup.</h2>
          </div>
          <div className="md:col-span-7 grid sm:grid-cols-2 gap-x-8 gap-y-2.5 font-mono text-xs text-bone/90">
            {[
              '— MongoDB persistence & Mongoose schemas',
              '— bcrypt + httpOnly JWT authentication',
              '— Server-side workspace RBAC on every route',
              '— Zod input & ObjectId validation',
              '— Kahn DAG sort with cycle rejection',
              '— Append-only audit log with diffs',
              '— JSON, Markdown & print recovery plans',
              '— 19 passing Vitest + Supertest specs',
            ].map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Final Action & Colophon Footer */}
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
