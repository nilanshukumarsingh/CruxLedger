import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, CheckCircle2, AlertTriangle, RotateCcw, ShieldAlert, Clock, Download, Copy, Check } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.jsx';
import { VerdictBadge, RecoveryModeBadge, ReversibilityBadge } from '../components/Badges.jsx';
import { api, getApiError } from '../api/client.js';
import { formatDateTime, formatMinutes } from '../utils/format.js';

export function RecoveryPlanPage() {
  const { releaseId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get(`/releases/${releaseId}/recovery-plan`);
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getApiError(err, 'Failed to generate recovery plan.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [releaseId]);

  const plan = data?.plan;

  const handleExportJson = () => {
    if (!plan) return;
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(plan.releaseKey || 'release').toLowerCase()}-recovery-plan.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    if (!plan) return;
    const lines = [
      `# ${plan.releaseKey} — ${plan.title}`,
      `Service: ${data.service?.name || '—'} | ${plan.fromVersion} → ${plan.toVersion}`,
      `Verdict: **${plan.verdict}** | Recovery Mode: **${plan.recoveryMode}** | Evidence Coverage: **${plan.evidenceCoverage}%**`,
      '',
      `## Before Rollback Frontier (${plan.beforeFrontier.label})`,
      ...plan.beforeFrontier.steps.map(
        (s) => `- **Undo Step ${s.position} (${s.title})** [${s.reversibility}]: ${s.actionSummary}`
      ),
      '',
      `## After Rollback Frontier (${plan.afterFrontier.label})`,
      ...(plan.afterFrontier.steps.length
        ? plan.afterFrontier.steps.map(
            (s) => `- **Step ${s.position} (${s.title})** [${s.reversibility}]: ${s.actionSummary}`
          )
        : ['- All steps remain within the rollback frontier.']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <AppLayout>
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          to={`/releases/${releaseId}`}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-steel hover:text-lime transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Release Timeline
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyMarkdown}
            disabled={!plan}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-charcoal text-xs font-mono text-bone hover:border-lime/40 transition disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-lime" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied MD' : 'Copy Markdown'}
          </button>
          <button
            onClick={handleExportJson}
            disabled={!plan}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-charcoal text-xs font-mono text-bone hover:border-lime/40 transition disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-lime text-graphite text-xs font-semibold hover:bg-lime-dim transition"
          >
            <Printer className="w-3.5 h-3.5" /> Print Plan
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-charcoal border border-border p-12 text-center font-mono text-sm text-steel">
          Generating deterministic recovery plan...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-vermilion/40 bg-vermilion/10 p-6 text-sm text-vermilion">{error}</div>
      ) : (
        <div className="space-y-6">
          <div className="print-card bg-charcoal border border-bone/20 panel-bevel p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] text-steel uppercase tracking-[0.18em] mb-1">
                  Deterministic Recovery Plan · {data.service?.name}
                </div>
                <h1 className="font-serif text-3xl sm:text-4xl text-bone leading-tight">
                  {plan.releaseKey} — {plan.title}
                </h1>
                <div className="text-xs font-mono text-steel mt-2">
                  {plan.fromVersion} → {plan.toVersion} · Generated {formatDateTime(plan.generatedAt)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <VerdictBadge verdict={plan.verdict} size="lg" />
                <RecoveryModeBadge mode={plan.recoveryMode} />
              </div>
            </div>
          </div>

          {/* BEFORE FRONTIER */}
          <section className="print-card bg-charcoal border border-lime/40 overflow-hidden">
            <div className="px-6 py-4 bg-lime/10 border-b border-lime/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-5 h-5 text-lime" />
                <div>
                  <h2 className="font-bold text-lime font-mono text-sm tracking-wider uppercase">
                    Before Rollback Frontier
                  </h2>
                  <p className="text-xs text-bone/90 mt-0.5">{plan.beforeFrontier.label}</p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-xs text-bone">
                <Clock className="w-3.5 h-3.5 text-lime" />
                Est. {formatMinutes(plan.beforeFrontier.estimatedRecoveryMinutes)}
              </div>
            </div>

            <div className="p-6 space-y-3">
              {plan.beforeFrontier.steps.length === 0 ? (
                <p className="text-sm text-steel">No rollback-safe steps before the frontier.</p>
              ) : (
                plan.beforeFrontier.steps.map((s) => (
                  <div key={s.stepId} className="rounded-lg bg-surface border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="font-medium text-bone text-sm">
                        <span className="font-mono text-lime mr-2">Undo Step {s.position}:</span>
                        {s.title}
                      </div>
                      <ReversibilityBadge value={s.reversibility} />
                    </div>
                    <p className="text-sm text-bone/85 leading-relaxed">{s.actionSummary}</p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-mono flex-wrap">
                      {s.actionVerified ? (
                        <span className="inline-flex items-center gap-1 text-lime">
                          <CheckCircle2 className="w-3 h-3" /> Documented action
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber">
                          <AlertTriangle className="w-3 h-3" /> Action unverified
                        </span>
                      )}
                      <span className="text-steel/50">·</span>
                      <span className={s.evidenceRequired && s.evidenceCount === 0 ? 'text-vermilion' : 'text-steel'}>
                        Evidence attached: {s.evidenceCount}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* AFTER FRONTIER */}
          <section className="print-card bg-charcoal border border-vermilion/45 overflow-hidden">
            <div className="px-6 py-4 bg-vermilion/10 border-b border-vermilion/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-vermilion" />
                <div>
                  <h2 className="font-bold text-vermilion font-mono text-sm tracking-wider uppercase">
                    After Rollback Frontier
                  </h2>
                  <p className="text-xs text-bone/90 mt-0.5">{plan.afterFrontier.label}</p>
                </div>
              </div>
              <RecoveryModeBadge mode={plan.afterFrontier.mode} />
            </div>

            <div className="p-6 space-y-3">
              {plan.afterFrontier.steps.length === 0 ? (
                <p className="text-sm text-lime">All modeled steps remain within the rollback frontier.</p>
              ) : (
                plan.afterFrontier.steps.map((s) => (
                  <div key={s.stepId} className="rounded-lg bg-surface border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="font-medium text-bone text-sm">
                        <span className="font-mono text-vermilion mr-2">Step {s.position}:</span>
                        {s.title}
                      </div>
                      <ReversibilityBadge value={s.reversibility} />
                    </div>
                    <p className="text-sm text-bone/85 leading-relaxed">{s.actionSummary}</p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-mono flex-wrap">
                      <span className="text-steel">Domain: {s.domain}</span>
                      <span className="text-steel/50">·</span>
                      <span className={s.evidenceRequired && s.evidenceCount === 0 ? 'text-vermilion font-medium' : 'text-steel'}>
                        Evidence attached: {s.evidenceCount}
                        {s.evidenceRequired && s.evidenceCount === 0 ? ' (required)' : ''}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </AppLayout>
  );
}
