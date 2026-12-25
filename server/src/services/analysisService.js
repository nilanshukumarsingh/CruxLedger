import { Release, ReleaseStep, Evidence } from '../models/index.js';
import { analyzeRelease } from './reversibilityEngine.js';
import { recordAudit } from './auditService.js';

/**
 * Recomputes deterministic reversibility analysis for a release, persists it
 * on the Release document, updates release status when appropriate, and logs
 * an audit event if the verdict, frontier, crux, or recovery mode changed.
 */
export async function recomputeAndPersistAnalysis(releaseId, actor = null, { forceAudit = false } = {}) {
  const release = await Release.findById(releaseId);
  if (!release) return null;

  const [steps, evidenceList] = await Promise.all([
    ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean(),
    Evidence.find({ releaseId: release._id }).lean(),
  ]);

  const previous = release.analysis?.toObject ? release.analysis.toObject() : release.analysis || {};
  const computed = analyzeRelease(steps, evidenceList);

  const persistedAnalysis = {
    verdict: computed.verdict,
    rollbackFrontierStepId: computed.rollbackFrontierStepId || null,
    criticalCruxStepId: computed.criticalCruxStepId || null,
    evidenceCoverage: computed.evidenceCoverage,
    recoveryMode: computed.recoveryMode,
    hasIrreversibleSteps: computed.hasIrreversibleSteps,
    unprovenClaimsCount: computed.unprovenClaimsCount,
    totalSteps: computed.totalSteps,
    safeStepsCount: computed.safeStepsCount,
    warnings: computed.warnings,
    analyzedAt: computed.analyzedAt,
  };

  const prevStatus = release.status;
  // Auto-sync DRAFT / BLOCKED / READY statuses with computed verdict
  if (['DRAFT', 'BLOCKED', 'READY'].includes(release.status)) {
    release.status = steps.length === 0 ? 'DRAFT' : computed.verdict;
  }

  const changed =
    String(previous.verdict || '') !== String(persistedAnalysis.verdict || '') ||
    String(previous.rollbackFrontierStepId || '') !== String(persistedAnalysis.rollbackFrontierStepId || '') ||
    String(previous.criticalCruxStepId || '') !== String(persistedAnalysis.criticalCruxStepId || '') ||
    String(previous.recoveryMode || '') !== String(persistedAnalysis.recoveryMode || '') ||
    Number(previous.evidenceCoverage ?? -1) !== Number(persistedAnalysis.evidenceCoverage ?? -1);

  release.analysis = persistedAnalysis;
  await release.save();

  if (changed || forceAudit) {
    await recordAudit({
      workspaceId: release.workspaceId,
      actor,
      entityType: 'RELEASE',
      entityId: release._id,
      releaseId: release._id,
      action: 'ANALYSIS_CHANGED',
      summary: `Verdict ${persistedAnalysis.verdict} · Coverage ${persistedAnalysis.evidenceCoverage}% · Mode ${persistedAnalysis.recoveryMode}`,
      metadata: {
        before: {
          verdict: previous.verdict || null,
          rollbackFrontierStepId: previous.rollbackFrontierStepId ? String(previous.rollbackFrontierStepId) : null,
          criticalCruxStepId: previous.criticalCruxStepId ? String(previous.criticalCruxStepId) : null,
          recoveryMode: previous.recoveryMode || null,
          evidenceCoverage: previous.evidenceCoverage ?? null,
        },
        after: {
          verdict: persistedAnalysis.verdict,
          rollbackFrontierStepId: persistedAnalysis.rollbackFrontierStepId
            ? String(persistedAnalysis.rollbackFrontierStepId)
            : null,
          criticalCruxStepId: persistedAnalysis.criticalCruxStepId ? String(persistedAnalysis.criticalCruxStepId) : null,
          recoveryMode: persistedAnalysis.recoveryMode,
          evidenceCoverage: persistedAnalysis.evidenceCoverage,
        },
      },
    });
  }

  if (prevStatus !== release.status) {
    await recordAudit({
      workspaceId: release.workspaceId,
      actor,
      entityType: 'RELEASE',
      entityId: release._id,
      releaseId: release._id,
      action: 'RELEASE_STATUS_CHANGED',
      summary: `Status changed ${prevStatus} → ${release.status}`,
      metadata: { before: prevStatus, after: release.status },
    });
  }

  return { release, analysis: persistedAnalysis, stepStates: computed.stepStates, orderedStepIds: computed.orderedStepIds };
}
