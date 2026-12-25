import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  RotateCcw,
  RefreshCw,
  XCircle,
  HelpCircle,
  ShieldCheck,
  GitBranch,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Terminal,
  Lock,
  Layers,
  ChevronRight,
} from 'lucide-react';
import { BrandLogo, LogoMark } from '../components/Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';

const INITIAL_DEMO_STEPS = [
  {
    pos: 1,
    title: 'Deploy API v2.8.0',
    domain: 'APPLICATION',
    reversibility: 'REVERSIBLE',
    compatible: true,
    evidenceRequired: true,
    hasEvidence: true,
  },
  {
    pos: 2,
    title: 'Add nullable price_snapshot',
    domain: 'DATABASE',
    reversibility: 'REVERSIBLE',
    compatible: true,
    evidenceRequired: true,
    hasEvidence: true,
  },
  {
    pos: 3,
    title: 'Backfill price snapshots',
    domain: 'DATA',
    reversibility: 'COMPENSATABLE',
    compatible: true,
    evidenceRequired: true,
    hasEvidence: true,
  },
  {
    pos: 4,
    title: 'Enable dual writes',
    domain: 'APPLICATION',
    reversibility: 'REVERSIBLE',
    compatible: true,
    evidenceRequired: true,
    hasEvidence: true,
  },
  {
    pos: 5,
    title: 'Switch reads to snapshot',
    domain: 'CONFIG',
    reversibility: 'REVERSIBLE',
    compatible: true,
    evidenceRequired: false,
    hasEvidence: false,
  },
  {
    pos: 6,
    title: 'Drop legacy price column',
    domain: 'DATABASE',
    reversibility: 'FORWARD_ONLY',
    compatible: false,
    evidenceRequired: true,
    hasEvidence: false,
  },
  {
    pos: 7,
    title: 'Activate billing webhook v2',
    domain: 'EXTERNAL_EFFECT',
    reversibility: 'IRREVERSIBLE',
    compatible: false,
    evidenceRequired: true,
    hasEvidence: false,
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
    if (!crossed) {
      frontier = s;
    }
  }

  const coverage = reqCount === 0 ? 100 : Math.round((verifiedCount / reqCount) * 100);
  const verdict = hasUnknown || verifiedCount < reqCount ? 'BLOCKED' : 'READY';
  return { frontier, crux, mode, coverage, verdict, missingEvidence: reqCount - verifiedCount };
}

function InteractiveFrontierPreview() {
  const [step6Compatible, setStep6Compatible] = useState(false);
  const [step6Evidence, setStep6Evidence] = useState(false);
  const [step7Evidence, setStep7Evidence] = useState(false);
  const [step4Unknown, setStep4Unknown] = useState(false);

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
    [step6Compatible, step6Evidence, step7Evidence, step4Unknown]
  );

  const result = useMemo(() => computeDemoAnalysis(steps), [steps]);

  const iconFor = (rev) => {
    if (rev === 'REVERSIBLE') return <RotateCcw className="w-3.5 h-3.5 text-lime" />;
    if (rev === 'COMPENSATABLE') return <RefreshCw className="w-3.5 h-3.5 text-amber" />;
    if (rev === 'FORWARD_ONLY') return <ArrowRight className="w-3.5 h-3.5 text-amber" />;
    if (rev === 'IRREVERSIBLE') return <XCircle className="w-3.5 h-3.5 text-vermilion" />;
    return <HelpCircle className="w-3.5 h-3.5 text-vermilion" />;
  };

  return (
    <div className="rounded-xl bg-charcoal border border-border shadow-panel overflow-hidden">
      {/* Window header */}
      <div className="px-4 py-3 border-b border-border bg-surface/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-vermilion/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-lime/70" />
          </div>
          <span className="font-mono text-xs text-bone/90 truncate">REL-1042 · checkout-api (v2.7.4 → v2.8.0)</span>
        </div>
        <span
          className={`shrink-0 font-mono text-[11px] font-semibold px-2 py-0.5 rounded border ${
            result.verdict === 'READY'
              ? 'bg-lime/10 text-lime border-lime/30'
              : 'bg-vermilion/10 text-vermilion border-vermilion/30'
          }`}
        >
          {result.verdict}
        </span>
      </div>

      {/* Live metrics strip */}
      <div className="grid grid-cols-3 divide-x divide-border border-b border-border bg-graphite/60">
        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-steel">Frontier</div>
          <div className="font-mono text-sm font-semibold text-lime mt-0.5">
            {result.frontier ? `Step ${result.frontier.pos}` : 'None'}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-steel">Recovery Mode</div>
          <div
            className={`font-mono text-sm font-semibold mt-0.5 ${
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
          <div className="text-[10px] font-mono uppercase tracking-wider text-steel">Evidence</div>
          <div className={`font-mono text-sm font-semibold mt-0.5 ${result.coverage === 100 ? 'text-lime' : 'text-amber'}`}>
            {result.coverage}%
          </div>
        </div>
      </div>

      {/* Interactive Timeline */}
      <div className="p-4 space-y-1.5">
        {steps.map((step) => {
          const isCrux = result.crux?.pos === step.pos;
          const isAfter = result.crux ? step.pos >= result.crux.pos : false;
          return (
            <React.Fragment key={step.pos}>
              {isCrux && (
                <div className="py-2 flex items-center gap-2.5" aria-label="Rollback frontier line">
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-lime/20 via-lime to-lime/20" />
                  <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-lime px-2 py-0.5 rounded border border-lime/40 bg-lime/10 frontier-glow">
                    ROLLBACK FRONTIER
                  </span>
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-lime/20 via-lime to-lime/20" />
                </div>
              )}
              <div
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs transition-all ${
                  isCrux
                    ? 'bg-vermilion/10 border-vermilion/45 text-bone'
                    : isAfter
                      ? 'bg-surface/40 border-border/70 text-bone/75'
                      : 'bg-surface border-border text-bone'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] shrink-0 border ${
                      isCrux
                        ? 'rotate-45 rounded-[2px] border-vermilion bg-vermilion/20 text-vermilion'
                        : isAfter
                          ? 'border-border text-steel'
                          : 'border-lime/40 bg-lime/10 text-lime'
                    }`}
                  >
                    <span className={isCrux ? '-rotate-45' : ''}>{step.pos}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium truncate">{step.title}</div>
                    <div className="font-mono text-[10px] text-steel">{step.domain}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {step.evidenceRequired && !step.hasEvidence && (
                    <span className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-vermilion/10 text-vermilion border border-vermilion/25">
                      No evidence
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-graphite border border-border">
                    {iconFor(step.reversibility)}
                    <span className="hidden sm:inline">{step.reversibility.replace('_', ' ')}</span>
                  </span>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Interactive Controls */}
      <div className="px-4 py-3 border-t border-border bg-graphite/80">
        <div className="text-[10px] font-mono uppercase tracking-wider text-steel mb-2">
          Toggle release facts — watch the frontier recompute deterministically
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStep4Unknown((v) => !v)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
              step4Unknown
                ? 'bg-vermilion/15 border-vermilion/50 text-vermilion'
                : 'bg-surface border-border text-steel hover:text-bone'
            }`}
          >
            {step4Unknown ? '✓ Step 4 UNKNOWN' : 'Mark Step 4 UNKNOWN'}
          </button>
          <button
            type="button"
            onClick={() => setStep6Compatible((v) => !v)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
              step6Compatible
                ? 'bg-lime/15 border-lime/50 text-lime'
                : 'bg-surface border-border text-steel hover:text-bone'
            }`}
          >
            {step6Compatible ? '✓ Step 6 Old-ver OK' : 'Make Step 6 Compatible'}
          </button>
          <button
            type="button"
            onClick={() => setStep6Evidence((v) => !v)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
              step6Evidence
                ? 'bg-lime/15 border-lime/50 text-lime'
                : 'bg-surface border-border text-steel hover:text-bone'
            }`}
          >
            {step6Evidence ? '✓ Step 6 Evidence' : '+ Step 6 Evidence'}
          </button>
          <button
            type="button"
            onClick={() => setStep7Evidence((v) => !v)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
              step7Evidence
                ? 'bg-lime/15 border-lime/50 text-lime'
                : 'bg-surface border-border text-steel hover:text-bone'
            }`}
          >
            {step7Evidence ? '✓ Step 7 Evidence' : '+ Step 7 Evidence'}
          </button>
        </div>
      </div>
    </div>
  );
}

const COMPARISONS = [
  { tool: 'Argo Rollouts', focus: 'Runtime canary / blue-green promotion for Kubernetes', diff: 'Models semantic reversibility across DB, data, code & external webhooks before rollout.' },
  { tool: 'Flyway / Atlas', focus: 'Database schema migrations & SQL safety checks', diff: 'Treats DB migrations as one node inside a full cross-layer release graph.' },
  { tool: 'Preflite', focus: 'Broad pre-deployment readiness checklists', diff: 'Derives an ordered rollback frontier from state transitions & DAG dependencies.' },
  { tool: 'deploy-risk', focus: 'Rule-based diff risk scoring for PRs', diff: 'Reasons about recovery semantics and ordering instead of generic risk points.' },
  { tool: 'incident.io', focus: 'Post-incident & during-incident investigation', diff: 'Prevents blind spots before the deployment begins, with deterministic recovery plans.' },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-graphite text-bone bg-grid-subtle">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-graphite/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="hover:opacity-90 transition">
            <BrandLogo />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-steel">
            <a href="#how-it-works" className="hover:text-bone transition">Engine</a>
            <a href="#compare" className="hover:text-bone transition">Differentiation</a>
            <a href="#architecture" className="hover:text-bone transition">Architecture</a>
            <a href="#security" className="hover:text-bone transition">Security</a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite font-semibold text-sm hover:bg-lime-dim transition"
              >
                Open Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-md text-sm font-medium text-bone/90 hover:text-lime transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite font-semibold text-sm hover:bg-lime-dim transition"
                >
                  Get started <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-charcoal border border-border text-xs font-mono text-lime">
              <span className="w-1.5 h-1.5 rounded-full bg-lime animate-pulse" />
              Deterministic Reversibility Graph
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-bone">
              Know exactly when a release stops being{' '}
              <span className="text-lime">reversible.</span>
            </h1>

            <p className="text-base sm:text-lg text-steel leading-relaxed max-w-xl">
              CI tells you if tests passed. Telemetry tells you if latency spiked.{' '}
              <span className="text-bone font-medium">CruxLedger</span> models every state-changing step as a
              dependency graph and computes your exact <span className="font-mono text-lime">ROLLBACK FRONTIER</span>,
              critical crux, recovery mode, and missing safety evidence — before you deploy.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-lime text-graphite font-semibold text-sm hover:bg-lime-dim transition"
              >
                {user ? 'Go to Workspace' : 'Model your first release'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-charcoal border border-border text-bone font-medium text-sm hover:border-lime/50 transition"
              >
                <Terminal className="w-4 h-4 text-lime" />
                Explore REL-1042 Demo
              </Link>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-border/80">
              <div>
                <div className="font-mono text-sm font-semibold text-bone">0 LLMs</div>
                <div className="text-xs text-steel">Deterministic core</div>
              </div>
              <div>
                <div className="font-mono text-sm font-semibold text-bone">DAG</div>
                <div className="text-xs text-steel">Cycle-checked graph</div>
              </div>
              <div>
                <div className="font-mono text-sm font-semibold text-bone">100%</div>
                <div className="text-xs text-steel">Explainable output</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <InteractiveFrontierPreview />
          </div>
        </div>
      </section>

      {/* Core Mechanism */}
      <section id="how-it-works" className="border-t border-border bg-charcoal/40 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <div className="font-mono text-xs uppercase tracking-widest text-lime mb-2">
              Not a checklist. An executable model.
            </div>
            <h2 className="text-3xl font-bold tracking-tight">Four deterministic outputs for every release.</h2>
            <p className="text-steel mt-3">
              No opaque risk score. Every verdict comes straight from step recovery semantics, dependency
              propagation, and attached verification evidence.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: GitBranch,
                title: 'Rollback Frontier',
                body: 'The exact last step after which redeploying the previous application version safely restores prior behavior.',
                accent: 'text-lime',
              },
              {
                icon: AlertTriangle,
                title: 'Critical Crux',
                body: 'The earliest state transition that breaks old-version compatibility or destroys an available recovery path.',
                accent: 'text-vermilion',
              },
              {
                icon: Layers,
                title: 'Recovery Mode',
                body: 'Explicitly classifies post-frontier recovery as ROLLBACK, COMPENSATE, FIX FORWARD, or UNKNOWN.',
                accent: 'text-amber',
              },
              {
                icon: FileCheck2,
                title: 'Evidence Gating',
                body: 'Blocks readiness when required verification artifacts are missing or any step has UNKNOWN recoverability.',
                accent: 'text-lime',
              },
            ].map(({ icon: Icon, title, body, accent }) => (
              <div key={title} className="rounded-xl bg-charcoal border border-border p-6 hover:border-lime/30 transition">
                <div className={`w-10 h-10 rounded-lg bg-surface border border-border flex items-center justify-center mb-4 ${accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-bone mb-2">{title}</h3>
                <p className="text-sm text-steel leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Strategic Pipeline / Architecture */}
      <section id="architecture" className="border-t border-border py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <div className="font-mono text-xs uppercase tracking-widest text-lime mb-2">Where CruxLedger sits</div>
            <h2 className="text-3xl font-bold tracking-tight">Between understanding change and executing it.</h2>
          </div>

          <div className="grid md:grid-cols-4 gap-4 items-stretch">
            {[
              { step: '01', name: 'Code Intelligence', tool: 'CodeZero / PR Review', desc: 'Understand what code and schema will change.', active: false },
              { step: '02', name: 'Reversibility Model', tool: 'CruxLedger', desc: 'Compute whether you can safely undo it.', active: true },
              { step: '03', name: 'Deployment Engine', tool: 'CI/CD · Argo · K8s', desc: 'Execute the release pipeline safely.', active: false },
              { step: '04', name: 'Observability', tool: 'Drasil · Shankh · Alerts', desc: 'Monitor production and trigger recovery.', active: false },
            ].map((node, idx) => (
              <div key={node.name} className="relative flex items-stretch">
                <div
                  className={`flex-1 rounded-xl p-5 border ${
                    node.active
                      ? 'bg-lime/5 border-lime/50 frontier-glow'
                      : 'bg-charcoal border-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs text-steel">{node.step}</span>
                    {node.active && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-lime text-graphite font-semibold">
                        YOU ARE HERE
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-bone">{node.name}</div>
                  <div className={`font-mono text-xs mt-0.5 ${node.active ? 'text-lime' : 'text-steel'}`}>
                    {node.tool}
                  </div>
                  <p className="text-sm text-steel mt-2">{node.desc}</p>
                </div>
                {idx < 3 && (
                  <ChevronRight className="hidden md:block w-5 h-5 text-steel/60 self-center -mx-2 z-10 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section id="compare" className="border-t border-border bg-charcoal/40 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <div className="font-mono text-xs uppercase tracking-widest text-lime mb-2">Differentiation</div>
            <h2 className="text-3xl font-bold tracking-tight">Built for a gap adjacent tools leave open.</h2>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-charcoal">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface/60 text-[11px] font-mono uppercase tracking-wider text-steel">
                  <th className="py-3.5 px-5">Product / Approach</th>
                  <th className="py-3.5 px-5">Primary Focus</th>
                  <th className="py-3.5 px-5">Where CruxLedger Differs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {COMPARISONS.map((row) => (
                  <tr key={row.tool} className="hover:bg-surface/40 transition">
                    <td className="py-4 px-5 font-mono font-medium text-bone whitespace-nowrap">{row.tool}</td>
                    <td className="py-4 px-5 text-steel">{row.focus}</td>
                    <td className="py-4 px-5 text-bone/90">{row.diff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Security & Engineering */}
      <section id="security" className="border-t border-border py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-charcoal border border-border p-8 sm:p-10 grid md:grid-cols-2 gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-lime mb-3">
                <Lock className="w-3.5 h-3.5" />
                Engineered for real teams
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Real persistence, real authorization, real audit trail.
              </h2>
              <p className="text-steel mt-3 leading-relaxed">
                Every mutation persists to MongoDB, enforces server-side workspace RBAC, validates the step DAG against
                cycles and cross-release references, and records before/after diffs in an append-only audit timeline.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 font-mono text-xs">
              {[
                'bcrypt + httpOnly JWT auth',
                'Workspace-scoped RBAC',
                'Zod request validation',
                'Helmet + CORS + rate limits',
                'Kahn topological DAG sort',
                'Deterministic recovery plan',
                'Append-only audit events',
                'Vitest + Supertest suite',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-surface border border-border text-bone/90">
                  <CheckCircle2 className="w-3.5 h-3.5 text-lime shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-border bg-charcoal/50 py-16">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex justify-center mb-5">
            <LogoMark className="w-12 h-12" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Stop guessing where rollback ends.
          </h2>
          <p className="text-steel mt-3 max-w-xl mx-auto">
            Sign in with the seeded Northstar Commerce demo workspace to inspect <span className="font-mono text-bone">REL-1042</span>, delete evidence, reorder steps, and watch the frontier recalculate live.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-lime text-graphite font-semibold text-sm hover:bg-lime-dim transition"
            >
              Start modeling releases <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-surface border border-border text-bone font-medium text-sm hover:border-lime/40 transition"
            >
              <ShieldCheck className="w-4 h-4 text-lime" />
              Sign in to demo
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-steel">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="hidden sm:inline text-border">|</span>
            <span>Every release changes state. Know which changes you can undo.</span>
          </div>
          <div className="flex items-center gap-5 font-mono">
            <a
              href="https://github.com/nilanshukumarsingh/CruxLedger"
              target="_blank"
              rel="noreferrer"
              className="hover:text-lime transition"
            >
              GitHub
            </a>
            <Link to="/login" className="hover:text-lime transition">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-lime transition">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
