/**
 * Deterministic Reversibility Engine for CruxLedger.
 *
 * Pure function module — no database calls, no LLM calls, no side effects.
 * Computes the rollback frontier, critical crux, recovery mode, evidence coverage,
 * warnings, dependency propagation, and structured recovery plan.
 */

const idStr = (v) => (v == null ? null : String(v._id ?? v));

/**
 * Validates that the release steps form a DAG and returns a deterministic
 * topological ordering (breaking ties by ascending `position`).
 */
export function topologicalSortSteps(steps) {
  const stepMap = new Map();
  for (const step of steps) {
    stepMap.set(idStr(step), step);
  }

  const inDegree = new Map();
  const adj = new Map();

  for (const step of steps) {
    const id = idStr(step);
    inDegree.set(id, 0);
    adj.set(id, []);
  }

  for (const step of steps) {
    const id = idStr(step);
    const deps = Array.isArray(step.dependsOn) ? step.dependsOn : [];
    const seen = new Set();

    for (const rawDep of deps) {
      const depId = idStr(rawDep);
      if (!depId || seen.has(depId)) continue;
      seen.add(depId);

      if (depId === id) {
        return { ok: false, errorCode: 'SELF_DEPENDENCY', message: `Step "${step.title}" cannot depend on itself.` };
      }
      if (!stepMap.has(depId)) {
        return {
          ok: false,
          errorCode: 'INVALID_DEPENDENCY',
          message: `Step "${step.title}" references a dependency outside this release.`,
        };
      }
      adj.get(depId).push(id);
      inDegree.set(id, inDegree.get(id) + 1);
    }
  }

  // Min-heap style queue sorted by step.position for deterministic human-readable ordering
  const ready = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(id);
  }
  const sortByPosition = (a, b) => (stepMap.get(a).position ?? 0) - (stepMap.get(b).position ?? 0);
  ready.sort(sortByPosition);

  const ordered = [];
  while (ready.length > 0) {
    const currentId = ready.shift();
    ordered.push(stepMap.get(currentId));

    for (const nextId of adj.get(currentId)) {
      const nextDeg = inDegree.get(nextId) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        ready.push(nextId);
        ready.sort(sortByPosition);
      }
    }
  }

  if (ordered.length !== steps.length) {
    return {
      ok: false,
      errorCode: 'DEPENDENCY_CYCLE',
      message: 'Dependency graph contains a cycle. Release steps must form a directed acyclic graph (DAG).',
    };
  }

  return { ok: true, ordered, stepMap };
}

/**
 * Checks if adding/updating a dependency list would create a cycle or invalid reference.
 */
export function validateStepGraph(steps) {
  const result = topologicalSortSteps(steps);
  return result.ok
    ? { valid: true, ordered: result.ordered }
    : { valid: false, errorCode: result.errorCode, message: result.message };
}

/**
 * Computes reverse-reachability ancestor status so any step depending on an
 * unsafe/irrecoverable ancestor inherits that limitation.
 */
function buildAncestorStatus(ordered) {
  // Maps stepId -> { compromised: boolean, reason: string|null, rootCruxId: string|null }
  const stateById = new Map();

  for (const step of ordered) {
    const id = idStr(step);
    const deps = (Array.isArray(step.dependsOn) ? step.dependsOn : []).map(idStr).filter(Boolean);

    let compromisedBy = null;
    for (const depId of deps) {
      const depState = stateById.get(depId);
      if (depState?.compromised) {
        compromisedBy = depState;
        break;
      }
    }

    const selfBreaksRollback =
      step.reversibility === 'UNKNOWN' ||
      step.reversibility === 'IRREVERSIBLE' ||
      step.reversibility === 'FORWARD_ONLY' ||
      step.oldVersionCompatible === false;

    if (selfBreaksRollback) {
      stateById.set(id, {
        compromised: true,
        rootCruxId: id,
        reversibility: step.reversibility,
        oldVersionCompatible: step.oldVersionCompatible,
      });
    } else if (compromisedBy) {
      stateById.set(id, {
        compromised: true,
        rootCruxId: compromisedBy.rootCruxId,
        reversibility: compromisedBy.reversibility,
        oldVersionCompatible: compromisedBy.oldVersionCompatible,
      });
    } else {
      stateById.set(id, { compromised: false, rootCruxId: null });
    }
  }

  return stateById;
}

/**
 * Core deterministic analysis function.
 *
 * @param {Array} steps - ReleaseStep documents (or plain objects)
 * @param {Array} evidenceList - Evidence documents belonging to the release
 * @returns {Object} analysis result
 */
export function analyzeRelease(steps = [], evidenceList = []) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return {
      verdict: 'BLOCKED',
      rollbackFrontierStepId: null,
      criticalCruxStepId: null,
      evidenceCoverage: 100,
      recoveryMode: 'ROLLBACK',
      hasIrreversibleSteps: false,
      unprovenClaimsCount: 0,
      totalSteps: 0,
      safeStepsCount: 0,
      orderedStepIds: [],
      stepStates: {},
      warnings: [
        {
          code: 'NO_STEPS',
          stepId: null,
          stepPosition: null,
          stepTitle: null,
          severity: 'BLOCKING',
          message: 'Release has no steps yet. Add at least one state-changing step to compute a rollback frontier.',
        },
      ],
      analyzedAt: new Date(),
    };
  }

  const sorted = topologicalSortSteps(steps);
  if (!sorted.ok) {
    return {
      verdict: 'BLOCKED',
      rollbackFrontierStepId: null,
      criticalCruxStepId: null,
      evidenceCoverage: 0,
      recoveryMode: 'UNKNOWN',
      hasIrreversibleSteps: false,
      unprovenClaimsCount: 0,
      totalSteps: steps.length,
      safeStepsCount: 0,
      orderedStepIds: [],
      stepStates: {},
      warnings: [
        {
          code: sorted.errorCode,
          stepId: null,
          stepPosition: null,
          stepTitle: null,
          severity: 'BLOCKING',
          message: sorted.message,
        },
      ],
      analyzedAt: new Date(),
    };
  }

  const { ordered } = sorted;

  // Group verified evidence counts by stepId
  const evidenceCountByStep = new Map();
  for (const ev of evidenceList) {
    const sid = idStr(ev.stepId);
    if (!sid) continue;
    evidenceCountByStep.set(sid, (evidenceCountByStep.get(sid) || 0) + 1);
  }

  const ancestorStates = buildAncestorStatus(ordered);

  const warnings = [];
  let rollbackFrontierStep = null;
  let criticalCruxStep = null;
  let recoveryMode = 'ROLLBACK';
  let hasUnknown = false;
  let hasIrreversibleSteps = false;
  let requiredEvidenceSteps = 0;
  let verifiedRequiredEvidenceSteps = 0;
  let frontierCrossed = false;
  let safeStepsCount = 0;
  const stepStates = {};

  for (const step of ordered) {
    const sid = idStr(step);
    const evCount = evidenceCountByStep.get(sid) || (Array.isArray(step.evidenceIds) ? step.evidenceIds.length : 0);
    const hasEvidence = evCount > 0;
    const ancestor = ancestorStates.get(sid);

    if (step.reversibility === 'IRREVERSIBLE') {
      hasIrreversibleSteps = true;
    }

    if (step.evidenceRequired) {
      requiredEvidenceSteps += 1;
      if (hasEvidence) {
        verifiedRequiredEvidenceSteps += 1;
      } else {
        warnings.push({
          code: 'MISSING_EVIDENCE',
          stepId: step._id ?? sid,
          stepPosition: step.position,
          stepTitle: step.title,
          severity: 'BLOCKING',
          message: `Step ${step.position} ("${step.title}") requires verification evidence before release.`,
        });
      }
    }

    if (step.reversibility === 'UNKNOWN') {
      hasUnknown = true;
      warnings.push({
        code: 'UNKNOWN_REVERSIBILITY',
        stepId: step._id ?? sid,
        stepPosition: step.position,
        stepTitle: step.title,
        severity: 'BLOCKING',
        message: `Step ${step.position} ("${step.title}") has UNKNOWN recoverability and is treated as unsafe.`,
      });
      if (!criticalCruxStep) {
        criticalCruxStep = step;
        recoveryMode = 'UNKNOWN';
      }
      frontierCrossed = true;
      stepStates[sid] = { zone: 'AFTER_FRONTIER', inheritedConstraint: false };
      continue;
    }

    const breaksCompatibility = step.oldVersionCompatible === false;
    const nonReversibleClass =
      step.reversibility === 'IRREVERSIBLE' || step.reversibility === 'FORWARD_ONLY';

    if (!frontierCrossed && (breaksCompatibility || nonReversibleClass)) {
      criticalCruxStep = step;
      frontierCrossed = true;

      if (step.reversibility === 'COMPENSATABLE' && breaksCompatibility) {
        recoveryMode = 'COMPENSATE';
        warnings.push({
          code: 'COMPENSATABLE_BOUNDARY',
          stepId: step._id ?? sid,
          stepPosition: step.position,
          stepTitle: step.title,
          severity: 'WARNING',
          message: `Step ${step.position} ("${step.title}") breaks old-version compatibility. Recovery requires compensation.`,
        });
      } else if (step.reversibility === 'IRREVERSIBLE') {
        recoveryMode = 'FIX_FORWARD';
        warnings.push({
          code: 'IRREVERSIBLE_STEP',
          stepId: step._id ?? sid,
          stepPosition: step.position,
          stepTitle: step.title,
          severity: 'WARNING',
          message: `Step ${step.position} ("${step.title}") is IRREVERSIBLE. Prior state cannot be restored after execution.`,
        });
      } else {
        recoveryMode = 'FIX_FORWARD';
        warnings.push({
          code: 'COMPATIBILITY_BREAK',
          stepId: step._id ?? sid,
          stepPosition: step.position,
          stepTitle: step.title,
          severity: 'WARNING',
          message: `Step ${step.position} ("${step.title}") ends compatibility with the previous application version. Rollback frontier stops before this step.`,
        });
      }

      stepStates[sid] = { zone: 'CRITICAL_CRUX', inheritedConstraint: false };
      continue;
    }

    if (!frontierCrossed && ancestor?.compromised) {
      warnings.push({
        code: 'DEPENDENCY_CONSTRAINT',
        stepId: step._id ?? sid,
        stepPosition: step.position,
        stepTitle: step.title,
        severity: 'WARNING',
        message: `Step ${step.position} ("${step.title}") depends on a step whose recovery path is compromised.`,
      });
      stepStates[sid] = { zone: 'AFTER_FRONTIER', inheritedConstraint: true };
      frontierCrossed = true;
      if (!criticalCruxStep) criticalCruxStep = step;
      continue;
    }

    if (!frontierCrossed) {
      rollbackFrontierStep = step;
      safeStepsCount += 1;
      stepStates[sid] = { zone: 'BEFORE_FRONTIER', inheritedConstraint: false };
    } else {
      if (step.reversibility === 'IRREVERSIBLE') {
        warnings.push({
          code: 'IRREVERSIBLE_STEP',
          stepId: step._id ?? sid,
          stepPosition: step.position,
          stepTitle: step.title,
          severity: 'WARNING',
          message: `Step ${step.position} ("${step.title}") introduces an irreversible change after the rollback frontier.`,
        });
      }
      stepStates[sid] = {
        zone: 'AFTER_FRONTIER',
        inheritedConstraint: Boolean(ancestor?.compromised && ancestor.rootCruxId !== sid),
      };
    }
  }

  const unprovenClaimsCount = requiredEvidenceSteps - verifiedRequiredEvidenceSteps;
  const evidenceCoverage =
    requiredEvidenceSteps === 0
      ? 100
      : Math.round((verifiedRequiredEvidenceSteps / requiredEvidenceSteps) * 100);

  const hasBlockingWarnings = warnings.some((w) => w.severity === 'BLOCKING');
  const verdict = hasUnknown || unprovenClaimsCount > 0 || hasBlockingWarnings ? 'BLOCKED' : 'READY';

  return {
    verdict,
    rollbackFrontierStepId: rollbackFrontierStep ? rollbackFrontierStep._id ?? idStr(rollbackFrontierStep) : null,
    criticalCruxStepId: criticalCruxStep ? criticalCruxStep._id ?? idStr(criticalCruxStep) : null,
    evidenceCoverage,
    recoveryMode,
    hasIrreversibleSteps,
    unprovenClaimsCount,
    totalSteps: ordered.length,
    safeStepsCount,
    orderedStepIds: ordered.map((s) => idStr(s)),
    stepStates,
    warnings,
    analyzedAt: new Date(),
  };
}

/**
 * Generates a deterministic, human-readable recovery plan from the release steps
 * and computed analysis. Never invents shell commands.
 */
export function generateRecoveryPlan(release, steps = [], evidenceList = [], analysisInput = null) {
  const analysis = analysisInput || analyzeRelease(steps, evidenceList);
  const sorted = topologicalSortSteps(steps);
  const ordered = sorted.ok ? sorted.ordered : [...steps].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const evidenceByStep = new Map();
  for (const ev of evidenceList) {
    const sid = idStr(ev.stepId);
    if (!evidenceByStep.has(sid)) evidenceByStep.set(sid, []);
    evidenceByStep.get(sid).push(ev);
  }

  const cruxId = idStr(analysis.criticalCruxStepId);
  const beforeSteps = [];
  const afterSteps = [];
  let crossed = false;

  for (const step of ordered) {
    const sid = idStr(step);
    if (cruxId && sid === cruxId) {
      crossed = true;
    }

    const stepEvidence = evidenceByStep.get(sid) || [];
    const entry = {
      stepId: sid,
      position: step.position,
      title: step.title,
      domain: step.domain,
      effect: step.effect,
      reversibility: step.reversibility,
      oldVersionCompatible: step.oldVersionCompatible,
      estimatedRecoveryMinutes: step.estimatedRecoveryMinutes ?? null,
      evidenceRequired: Boolean(step.evidenceRequired),
      evidenceCount: stepEvidence.length,
      actionSummary: '',
      actionVerified: false,
      dependencies: (step.dependsOn || []).map(idStr),
    };

    if (!crossed) {
      if (step.reversibility === 'COMPENSATABLE') {
        entry.actionSummary =
          step.compensationAction?.trim() ||
          'Compensation action is unverified — specify a compensating procedure before release.';
        entry.actionVerified = Boolean(step.compensationAction?.trim());
      } else {
        entry.actionSummary =
          step.reverseAction?.trim() ||
          'Recovery action is unverified — document the reversal steps before release.';
        entry.actionVerified = Boolean(step.reverseAction?.trim());
      }
      beforeSteps.push(entry);
    } else {
      if (step.reversibility === 'COMPENSATABLE') {
        entry.actionSummary =
          step.compensationAction?.trim() ||
          'Compensation action is unverified — rollback unavailable after frontier.';
        entry.actionVerified = Boolean(step.compensationAction?.trim());
      } else if (step.reversibility === 'IRREVERSIBLE') {
        entry.actionSummary =
          'Irreversible transition. Prior state cannot be restored; preserve affected datasets and initiate forward repair.';
        entry.actionVerified = false;
      } else if (step.reversibility === 'UNKNOWN') {
        entry.actionSummary =
          'Recoverability is UNKNOWN. Halt rollout and establish recovery semantics before executing.';
        entry.actionVerified = false;
      } else {
        entry.actionSummary =
          step.compensationAction?.trim() ||
          step.reverseAction?.trim() ||
          'Rollback unavailable after this step. Recovery requires a forward fix procedure (currently unverified).';
        entry.actionVerified = Boolean(step.compensationAction?.trim() || step.reverseAction?.trim());
      }
      afterSteps.push(entry);
    }
  }

  // Reverse order for before-frontier unwinding
  const beforeMinutes = beforeSteps.reduce((acc, s) => acc + (Number(s.estimatedRecoveryMinutes) || 0), 0);
  const afterMinutes = afterSteps.reduce((acc, s) => acc + (Number(s.estimatedRecoveryMinutes) || 0), 0);

  return {
    releaseId: idStr(release),
    releaseKey: release?.releaseKey || '',
    title: release?.title || '',
    fromVersion: release?.fromVersion || '',
    toVersion: release?.toVersion || '',
    verdict: analysis.verdict,
    recoveryMode: analysis.recoveryMode,
    evidenceCoverage: analysis.evidenceCoverage,
    rollbackFrontierStepId: idStr(analysis.rollbackFrontierStepId),
    criticalCruxStepId: cruxId,
    generatedAt: new Date().toISOString(),
    beforeFrontier: {
      mode: 'ROLLBACK',
      label:
        beforeSteps.length > 0
          ? `Failure through Step ${beforeSteps[beforeSteps.length - 1].position}: Safe rollback to ${release?.fromVersion || 'previous version'}`
          : 'No rollback-safe steps before frontier',
      estimatedRecoveryMinutes: beforeMinutes,
      steps: [...beforeSteps].reverse(),
    },
    afterFrontier: {
      mode: analysis.recoveryMode === 'ROLLBACK' && afterSteps.length === 0 ? 'NONE' : analysis.recoveryMode,
      label:
        afterSteps.length > 0
          ? `Failure at or after Step ${afterSteps[0].position}: Rollback unavailable — ${analysis.recoveryMode.replace('_', ' ')}`
          : 'All steps remain within the rollback frontier',
      estimatedRecoveryMinutes: afterMinutes,
      steps: afterSteps,
    },
    warnings: analysis.warnings,
  };
}
