import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  FileCheck2,
  FileText,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  History,
  GitBranch,
  Clock,
  Paperclip,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout.jsx';
import {
  VerdictBadge,
  ReversibilityBadge,
  CompatibilityBadge,
  RecoveryModeBadge,
} from '../components/Badges.jsx';
import { StepEditorModal } from '../components/StepEditorModal.jsx';
import { EvidenceModal } from '../components/EvidenceModal.jsx';
import { api, getApiError } from '../api/client.js';
import { formatDateTime, formatMinutes } from '../utils/format.js';

export function ReleaseDetailPage() {
  const { releaseId } = useParams();
  const [release, setRelease] = useState(null);
  const [service, setService] = useState(null);
  const [steps, setSteps] = useState([]);
  const [role, setRole] = useState('VIEWER');
  const [auditEvents, setAuditEvents] = useState([]);
  const [tab, setTab] = useState('path');
  const [stepFilter, setStepFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState(null);
  const [evidenceStep, setEvidenceStep] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [relRes, auditRes] = await Promise.all([
        api.get(`/releases/${releaseId}`),
        api.get(`/releases/${releaseId}/audit`),
      ]);
      setRelease(relRes.data.release);
      setService(relRes.data.service);
      setSteps(relRes.data.steps || []);
      setRole(relRes.data.role);
      setAuditEvents(auditRes.data.events || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load release.'));
    } finally {
      setLoading(false);
    }
  }, [releaseId]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = role === 'OWNER' || role === 'EDITOR';

  const handleSaveStep = async (payload) => {
    if (editingStep) {
      await api.patch(`/steps/${editingStep._id}`, payload);
    } else {
      await api.post(`/releases/${releaseId}/steps`, payload);
    }
    await load();
  };

  const handleDeleteStep = async (step) => {
    if (!window.confirm(`Delete Step ${step.position}: "${step.title}"?`)) return;
    setBusy(true);
    try {
      await api.delete(`/steps/${step._id}`);
      await load();
    } catch (err) {
      setError(getApiError(err, 'Failed to delete step.'));
    } finally {
      setBusy(false);
    }
  };

  const handleMoveStep = async (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    const reordered = [...steps];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    setBusy(true);
    setError('');
    try {
      await api.post(`/releases/${releaseId}/steps/reorder`, {
        orderedStepIds: reordered.map((s) => s._id),
      });
      await load();
    } catch (err) {
      setError(getApiError(err, 'Failed to reorder steps.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAttachEvidence = async (stepId, payload) => {
    await api.post(`/steps/${stepId}/evidence`, payload);
    await load();
  };

  const handleDeleteEvidence = async (ev) => {
    if (!window.confirm(`Remove evidence "${ev.title}"? Readiness will recalculate immediately.`)) return;
    setBusy(true);
    try {
      await api.delete(`/evidence/${ev._id}`);
      await load();
    } catch (err) {
      setError(getApiError(err, 'Failed to delete evidence.'));
    } finally {
      setBusy(false);
    }
  };

  const handleReanalyze = async () => {
    setBusy(true);
    try {
      await api.post(`/releases/${releaseId}/analyze`);
      await load();
    } catch (err) {
      setError(getApiError(err, 'Re-analysis failed.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="rounded-xl bg-charcoal border border-border p-12 text-center font-mono text-sm text-steel">
          Loading release graph...
        </div>
      </AppLayout>
    );
  }

  if (!release) {
    return (
      <AppLayout>
        <div className="rounded-xl border border-vermilion/40 bg-vermilion/10 p-6 text-sm text-vermilion">
          {error || 'Release not found.'}
        </div>
      </AppLayout>
    );
  }

  const analysis = release.analysis || {};
  const frontierId = analysis.rollbackFrontierStepId ? String(analysis.rollbackFrontierStepId) : null;
  const cruxId = analysis.criticalCruxStepId ? String(analysis.criticalCruxStepId) : null;
  const frontierStep = steps.find((s) => String(s._id) === frontierId) || null;
  const cruxStep = steps.find((s) => String(s._id) === cruxId) || null;

  const beforeCount = steps.filter((s) => (s.state?.zone || 'BEFORE_FRONTIER') === 'BEFORE_FRONTIER').length;
  const afterCount = steps.length - beforeCount;
  const preFrontierMinutes = steps
    .filter((s) => (s.state?.zone || 'BEFORE_FRONTIER') === 'BEFORE_FRONTIER')
    .reduce((acc, s) => acc + (Number(s.estimatedRecoveryMinutes) || 0), 0);

  const visibleSteps = steps.filter((s) => {
    const zone = s.state?.zone || 'BEFORE_FRONTIER';
    if (stepFilter === 'BEFORE') return zone === 'BEFORE_FRONTIER';
    if (stepFilter === 'AFTER') return zone !== 'BEFORE_FRONTIER';
    if (stepFilter === 'MISSING_EVIDENCE') return s.evidenceRequired && (!s.evidence || s.evidence.length === 0);
    return true;
  });

  return (
    <AppLayout>
      {/* Top breadcrumb & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          to={service ? `/services/${service._id}` : '/dashboard'}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-steel hover:text-lime transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {service ? service.name : 'Dashboard'}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleReanalyze}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-charcoal text-xs font-mono text-bone hover:border-lime/40 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Re-analyze
          </button>
          <Link
            to={`/releases/${release._id}/recovery`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-charcoal text-xs font-mono text-lime hover:border-lime/50 transition"
          >
            <FileText className="w-3.5 h-3.5" />
            Recovery Plan
          </Link>
          {canEdit && (
            <button
              onClick={() => {
                setEditingStep(null);
                setStepModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-lime text-graphite text-xs font-semibold hover:bg-lime-dim transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Step
            </button>
          )}
        </div>
      </div>

      {/* Release Header */}
      <div className="rounded-2xl bg-charcoal border border-border panel-bevel p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono text-sm font-bold px-2.5 py-0.5 rounded bg-surface border border-border text-lime">
                {release.releaseKey}
              </span>
              <span className="font-mono text-xs text-steel">
                {release.fromVersion} <span className="text-lime">→</span> {release.toVersion}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface border border-border text-steel">
                {release.environment}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-bone mt-2.5">
              {release.title}
            </h1>
            {release.description && (
              <p className="text-sm text-steel mt-1.5 max-w-3xl leading-relaxed">{release.description}</p>
            )}
          </div>
          <VerdictBadge verdict={analysis.verdict || release.status} size="lg" />
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-border/80">
          <div className="px-3.5 py-2.5 rounded-lg bg-surface/70 border border-border">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-steel">Total Steps</div>
            <div className="font-mono text-lg font-bold text-bone tabular-nums mt-0.5">{steps.length}</div>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-surface/70 border border-border">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-steel">Rollback Safe</div>
            <div className="font-mono text-lg font-bold text-lime tabular-nums mt-0.5">{beforeCount}</div>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-surface/70 border border-border">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-steel">After Frontier</div>
            <div className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${afterCount > 0 ? 'text-vermilion' : 'text-steel'}`}>
              {afterCount}
            </div>
          </div>
          <div className="px-3.5 py-2.5 rounded-lg bg-surface/70 border border-border">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-steel">Pre-Frontier Undo</div>
            <div className="font-mono text-lg font-bold text-bone tabular-nums mt-0.5">
              {formatMinutes(preFrontierMinutes)}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-5 rounded-lg border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-sm text-vermilion">
          {error}
        </div>
      )}

      {/* Main Split: 65% Timeline / 35% Verdict Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 cols (~65%) */}
        <div className="lg:col-span-8">
          {/* Tabs & Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border mb-5">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setTab('path')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition ${
                  tab === 'path'
                    ? 'border-lime text-lime'
                    : 'border-transparent text-steel hover:text-bone'
                }`}
              >
                <GitBranch className="w-4 h-4" />
                Release Path ({steps.length})
              </button>
              <button
                onClick={() => setTab('audit')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition ${
                  tab === 'audit'
                    ? 'border-lime text-lime'
                    : 'border-transparent text-steel hover:text-bone'
                }`}
              >
                <History className="w-4 h-4" />
                Audit Timeline ({auditEvents.length})
              </button>
            </div>

            {tab === 'path' && steps.length > 0 && (
              <div className="flex items-center gap-1 pb-2 sm:pb-0 flex-wrap">
                {[
                  { key: 'ALL', label: 'All' },
                  { key: 'BEFORE', label: 'Safe' },
                  { key: 'AFTER', label: 'Post-Frontier' },
                  { key: 'MISSING_EVIDENCE', label: 'Missing Proof' },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStepFilter(f.key)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono border transition ${
                      stepFilter === f.key
                        ? 'bg-lime/15 border-lime/40 text-lime'
                        : 'bg-surface border-border text-steel hover:text-bone'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === 'path' ? (
            steps.length === 0 ? (
              <div className="rounded-xl bg-charcoal border border-border p-12 text-center">
                <p className="text-sm text-steel mb-4">
                  No state-changing steps modeled yet. Add your first deployment step to compute the rollback frontier.
                </p>
                {canEdit && (
                  <button
                    onClick={() => {
                      setEditingStep(null);
                      setStepModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim"
                  >
                    <Plus className="w-4 h-4" /> Add First Step
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-0">
                {visibleSteps.length === 0 ? (
                  <div className="rounded-xl bg-charcoal border border-border p-8 text-center text-sm text-steel">
                    No steps match the current filter.{' '}
                    <button onClick={() => setStepFilter('ALL')} className="text-lime font-mono hover:underline ml-1">
                      Show all steps
                    </button>
                  </div>
                ) : (
                  visibleSteps.map((step, visibleIdx) => {
                  const index = steps.findIndex((s) => String(s._id) === String(step._id));
                  const sid = String(step._id);
                  const isCrux = cruxId === sid;
                  const isFrontier = frontierId === sid;
                  const zone = step.state?.zone || 'BEFORE_FRONTIER';
                  const isAfter = zone === 'AFTER_FRONTIER' || zone === 'CRITICAL_CRUX';
                  const missingEv = step.evidenceRequired && (!step.evidence || step.evidence.length === 0);

                  return (
                    <React.Fragment key={sid}>
                      {/* Strong horizontal ROLLBACK FRONTIER crossbar right before the critical crux */}
                      {isCrux && (
                        <div className="py-4 flex items-center gap-3" role="separator" aria-label="Rollback frontier">
                          <div className="h-[2px] flex-1 bg-gradient-to-r from-lime/10 via-lime to-lime/30" />
                          <div className="px-3.5 py-1 rounded border border-lime/60 bg-graphite text-lime font-mono text-[11px] font-bold tracking-[0.22em] frontier-glow">
                            ROLLBACK FRONTIER
                          </div>
                          <div className="h-[2px] flex-1 bg-gradient-to-r from-lime/30 via-lime to-lime/10" />
                        </div>
                      )}

                      <div className="flex gap-3 sm:gap-4" id={`step-${step.position}`}>
                        {/* Vertical connector column */}
                        <div className="flex flex-col items-center w-8 shrink-0">
                          <div
                            className={`w-7 h-7 flex items-center justify-center font-mono text-xs font-semibold border-2 shrink-0 mt-4 ${
                              isCrux
                                ? 'rotate-45 rounded-[3px] border-vermilion bg-vermilion/20 text-vermilion'
                                : isAfter
                                  ? 'rounded-full border-border bg-surface text-steel'
                                  : 'rounded-full border-lime bg-lime/10 text-lime'
                            }`}
                            title={isCrux ? 'Critical Crux' : isFrontier ? 'Rollback Frontier' : `Step ${step.position}`}
                          >
                            <span className={isCrux ? '-rotate-45' : ''}>{step.position}</span>
                          </div>
                          {visibleIdx < visibleSteps.length - 1 && (
                            <div
                              className={`w-[2px] flex-1 my-1 ${
                                isFrontier ? 'bg-lime/55' : isAfter ? 'bg-border' : 'bg-lime/35'
                              }`}
                            />
                          )}
                        </div>

                        {/* Step Card */}
                        <div
                          className={`flex-1 min-w-0 mb-3 rounded-xl border p-4 card-bevel transition ${
                            isCrux
                              ? 'bg-vermilion/[0.06] border-vermilion/55'
                              : missingEv
                                ? 'bg-charcoal border-dashed border-vermilion/45'
                                : isFrontier
                                  ? 'bg-charcoal border-lime/45'
                                  : isAfter
                                    ? 'bg-charcoal/70 border-border/80'
                                    : 'bg-charcoal border-border hover:border-border/90'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold text-bone text-sm sm:text-base">{step.title}</h3>
                                {isCrux && (
                                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-vermilion/20 text-vermilion border border-vermilion/40">
                                    Critical Crux
                                  </span>
                                )}
                                {isFrontier && (
                                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-lime/15 text-lime border border-lime/40">
                                    Last Safe Step
                                  </span>
                                )}
                              </div>
                              {step.description && (
                                <p className="text-xs text-steel mt-1 leading-relaxed">{step.description}</p>
                              )}
                            </div>

                            {canEdit && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleMoveStep(index, -1)}
                                  disabled={index === 0 || busy}
                                  className="p-1.5 rounded border border-border text-steel hover:text-bone disabled:opacity-30"
                                  title="Move up"
                                  aria-label="Move step up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleMoveStep(index, 1)}
                                  disabled={index === steps.length - 1 || busy}
                                  className="p-1.5 rounded border border-border text-steel hover:text-bone disabled:opacity-30"
                                  title="Move down"
                                  aria-label="Move step down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingStep(step);
                                    setStepModalOpen(true);
                                  }}
                                  className="p-1.5 rounded border border-border text-steel hover:text-lime"
                                  title="Edit step"
                                  aria-label="Edit step"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteStep(step)}
                                  disabled={busy}
                                  className="p-1.5 rounded border border-border text-steel hover:text-vermilion"
                                  title="Delete step"
                                  aria-label="Delete step"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Badges */}
                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface border border-border text-steel uppercase">
                              {step.domain}
                            </span>
                            <ReversibilityBadge value={step.reversibility} />
                            <CompatibilityBadge compatible={step.oldVersionCompatible} />
                            {step.estimatedRecoveryMinutes != null && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-steel">
                                <Clock className="w-3 h-3" />
                                {formatMinutes(step.estimatedRecoveryMinutes)}
                              </span>
                            )}
                            {missingEv ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-vermilion/10 text-vermilion border border-vermilion/30">
                                <AlertTriangle className="w-3 h-3" />
                                Evidence missing
                              </span>
                            ) : step.evidenceRequired ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-lime/10 text-lime border border-lime/25">
                                <CheckCircle2 className="w-3 h-3" />
                                Evidence verified
                              </span>
                            ) : null}
                          </div>

                          {/* Recovery Action */}
                          {(step.reverseAction || step.compensationAction) && (
                            <div className="mt-3 px-3 py-2 rounded bg-graphite/70 border border-border/70 text-xs text-bone/80">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-steel mr-2">
                                {step.reverseAction ? 'Undo:' : 'Compensate:'}
                              </span>
                              {step.reverseAction || step.compensationAction}
                            </div>
                          )}

                          {/* Evidence list */}
                          <div className="mt-3 pt-3 border-t border-border/70">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-steel">
                                <FileCheck2 className="w-3.5 h-3.5" />
                                Evidence ({step.evidence?.length || 0})
                                {step.evidenceRequired && <span className="text-amber">*required</span>}
                              </span>
                              {canEdit && (
                                <button
                                  onClick={() => setEvidenceStep(step)}
                                  className="text-[11px] font-mono text-lime hover:underline"
                                >
                                  + Attach evidence
                                </button>
                              )}
                            </div>
                            {step.evidence?.length > 0 && (
                              <div className="space-y-1.5">
                                {step.evidence.map((ev) => (
                                  <div
                                    key={ev._id}
                                    className="flex items-start justify-between gap-2 px-2.5 py-2 rounded bg-surface border border-border text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-charcoal border border-border text-lime">
                                          {ev.type}
                                        </span>
                                        <span className="font-medium text-bone">{ev.title}</span>
                                      </div>
                                      {ev.reference && (
                                        <div className="flex items-center gap-1 text-[11px] font-mono text-steel mt-1 truncate">
                                          <Paperclip className="w-3 h-3 shrink-0" />
                                          <span className="truncate">{ev.reference}</span>
                                        </div>
                                      )}
                                      <div className="text-[10px] font-mono text-steel mt-0.5">
                                        Verified by {ev.verifiedBy || 'Unknown'} · {formatDateTime(ev.verifiedAt || ev.createdAt)}
                                      </div>
                                    </div>
                                    {canEdit && (
                                      <button
                                        onClick={() => handleDeleteEvidence(ev)}
                                        className="p-1 text-steel hover:text-vermilion shrink-0"
                                        title="Remove evidence"
                                        aria-label="Remove evidence"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                }))}
              </div>
            )
          ) : (
            /* Audit Timeline */
            <div className="rounded-xl bg-charcoal border border-border divide-y divide-border">
              {auditEvents.length === 0 ? (
                <div className="p-10 text-center text-sm text-steel">No audit events recorded yet.</div>
              ) : (
                auditEvents.map((ev) => (
                  <div key={ev._id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface border border-border text-lime">
                          {ev.action}
                        </span>
                        <span className="text-sm text-bone">{ev.summary}</span>
                      </div>
                      <div className="text-xs font-mono text-steel mt-1">
                        {ev.actorName || 'System'} · {formatDateTime(ev.createdAt)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* RIGHT 4 cols (~35%) Verdict Panel */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-6">
          <div className="rounded-xl bg-charcoal border border-border panel-bevel p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="font-mono text-xs uppercase tracking-widest text-steel">Release Verdict</span>
              <VerdictBadge verdict={analysis.verdict || release.status} />
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-steel">Rollback Safe Through</div>
                <div className="text-base font-semibold text-lime font-mono mt-0.5">
                  {frontierStep ? `Step ${frontierStep.position}` : 'None'}
                </div>
                <div className="text-xs text-steel mt-0.5">
                  {frontierStep ? frontierStep.title : 'No fully rollback-safe step before crux'}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-steel">Critical Crux</div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <div className={`text-base font-semibold font-mono ${cruxStep ? 'text-vermilion' : 'text-bone'}`}>
                    {cruxStep ? `Step ${cruxStep.position}` : 'None detected'}
                  </div>
                  {cruxStep && (
                    <a
                      href={`#step-${cruxStep.position}`}
                      onClick={() => {
                        setTab('path');
                        setStepFilter('ALL');
                      }}
                      className="text-[10px] font-mono text-vermilion/90 hover:text-vermilion hover:underline"
                    >
                      Jump →
                    </a>
                  )}
                </div>
                <div className="text-xs text-steel mt-0.5">
                  {cruxStep
                    ? cruxStep.title
                    : 'All modeled steps remain compatible with previous version.'}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-steel mb-1.5">
                  <span>Evidence Coverage</span>
                  <span className={analysis.evidenceCoverage === 100 ? 'text-lime' : 'text-amber'}>
                    {analysis.evidenceCoverage ?? 0}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden border border-border">
                  <div
                    className={`h-full transition-all duration-300 ${
                      analysis.evidenceCoverage === 100 ? 'bg-lime' : 'bg-amber'
                    }`}
                    style={{ width: `${analysis.evidenceCoverage ?? 0}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border">
                <span className="text-[11px] font-mono uppercase tracking-wider text-steel">
                  Recovery After Frontier
                </span>
                <RecoveryModeBadge mode={analysis.recoveryMode || 'ROLLBACK'} />
              </div>
            </div>

            <Link
              to={`/releases/${release._id}/recovery`}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-surface border border-border text-sm font-medium text-bone hover:border-lime/50 hover:text-lime transition"
            >
              <FileText className="w-4 h-4" />
              Open Recovery Plan
            </Link>
          </div>

          {/* Warnings */}
          <div className="rounded-xl bg-charcoal border border-border p-5">
            <div className="font-mono text-xs uppercase tracking-widest text-steel mb-3">
              Engine Diagnostics ({analysis.warnings?.length || 0})
            </div>
            {!analysis.warnings || analysis.warnings.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-lime">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>No blocking warnings or missing evidence claims.</span>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {analysis.warnings.map((w, idx) => (
                  <li
                    key={`${w.code}-${idx}`}
                    className={`p-3 rounded-lg border text-xs leading-relaxed ${
                      w.severity === 'BLOCKING'
                        ? 'bg-vermilion/10 border-vermilion/35 text-vermilion'
                        : 'bg-amber/10 border-amber/30 text-amber'
                    }`}
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider font-semibold mb-0.5">
                      {w.severity} · {w.code}
                    </div>
                    <div className="text-bone/90">{w.message}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <StepEditorModal
        open={stepModalOpen}
        onClose={() => setStepModalOpen(false)}
        onSave={handleSaveStep}
        step={editingStep}
        allSteps={steps}
      />

      <EvidenceModal
        open={Boolean(evidenceStep)}
        onClose={() => setEvidenceStep(null)}
        onSave={handleAttachEvidence}
        step={evidenceStep}
      />
    </AppLayout>
  );
}
