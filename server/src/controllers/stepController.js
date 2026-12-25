import mongoose from 'mongoose';
import { ReleaseStep, Evidence } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { loadReleaseWithAuth, loadStepWithAuth } from '../middleware/auth.js';
import { validateStepGraph } from '../services/reversibilityEngine.js';
import { recomputeAndPersistAnalysis } from '../services/analysisService.js';
import { recordAudit } from '../services/auditService.js';

export const createStep = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id, ['OWNER', 'EDITOR']);
  const existingSteps = await ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean();

  const deps = req.body.dependsOn || [];
  if (deps.length > 0) {
    const validIds = new Set(existingSteps.map((s) => String(s._id)));
    for (const depId of deps) {
      if (!validIds.has(String(depId))) {
        throw new AppError(400, 'INVALID_DEPENDENCY', 'Dependencies must reference steps within the same release.');
      }
    }
  }

  const nextPosition = req.body.position ?? existingSteps.length + 1;
  const candidateId = new mongoose.Types.ObjectId();

  const candidateStep = {
    _id: candidateId,
    releaseId: release._id,
    position: nextPosition,
    ...req.body,
  };

  const graphCheck = validateStepGraph([...existingSteps, candidateStep]);
  if (!graphCheck.valid) {
    throw new AppError(400, graphCheck.errorCode, graphCheck.message);
  }

  const step = await ReleaseStep.create(candidateStep);

  await recordAudit({
    workspaceId: release.workspaceId,
    actor: req.user,
    entityType: 'STEP',
    entityId: step._id,
    releaseId: release._id,
    action: 'STEP_CREATED',
    summary: `Added Step ${step.position}: ${step.title} (${step.reversibility})`,
    metadata: { position: step.position, reversibility: step.reversibility, domain: step.domain },
  });

  const result = await recomputeAndPersistAnalysis(release._id, req.user);
  res.status(201).json({ step, analysis: result.analysis, status: result.release.status });
});

export const updateStep = asyncHandler(async (req, res) => {
  const { step, release } = await loadStepWithAuth(req.params.stepId, req.user._id, ['OWNER', 'EDITOR']);
  const allSteps = await ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean();

  if (req.body.dependsOn !== undefined) {
    const validIds = new Set(allSteps.map((s) => String(s._id)));
    for (const depId of req.body.dependsOn) {
      if (String(depId) === String(step._id)) {
        throw new AppError(400, 'SELF_DEPENDENCY', 'A step cannot depend on itself.');
      }
      if (!validIds.has(String(depId))) {
        throw new AppError(400, 'INVALID_DEPENDENCY', 'Dependencies must reference steps within the same release.');
      }
    }
  }

  const before = {
    reversibility: step.reversibility,
    oldVersionCompatible: step.oldVersionCompatible,
    evidenceRequired: step.evidenceRequired,
  };

  const simulated = allSteps.map((s) =>
    String(s._id) === String(step._id) ? { ...s, ...req.body, _id: step._id } : s
  );

  const graphCheck = validateStepGraph(simulated);
  if (!graphCheck.valid) {
    throw new AppError(400, graphCheck.errorCode, graphCheck.message);
  }

  Object.assign(step, req.body);
  await step.save();

  const summaryParts = [];
  if (before.reversibility !== step.reversibility) {
    summaryParts.push(`${before.reversibility} → ${step.reversibility}`);
  }
  if (before.oldVersionCompatible !== step.oldVersionCompatible) {
    summaryParts.push(`oldVersionCompatible: ${before.oldVersionCompatible} → ${step.oldVersionCompatible}`);
  }

  await recordAudit({
    workspaceId: release.workspaceId,
    actor: req.user,
    entityType: 'STEP',
    entityId: step._id,
    releaseId: release._id,
    action: 'STEP_UPDATED',
    summary:
      summaryParts.length > 0
        ? `Updated Step ${step.position} (${step.title}): ${summaryParts.join(', ')}`
        : `Updated Step ${step.position}: ${step.title}`,
    metadata: { before, after: req.body },
  });

  const result = await recomputeAndPersistAnalysis(release._id, req.user);
  res.json({ step, analysis: result.analysis, status: result.release.status });
});

export const deleteStep = asyncHandler(async (req, res) => {
  const { step, release } = await loadStepWithAuth(req.params.stepId, req.user._id, ['OWNER', 'EDITOR']);

  await Promise.all([
    Evidence.deleteMany({ stepId: step._id }),
    ReleaseStep.updateMany({ releaseId: release._id }, { $pull: { dependsOn: step._id } }),
    ReleaseStep.deleteOne({ _id: step._id }),
  ]);

  // Re-number remaining positions cleanly to prevent gaps or duplicates
  const remaining = await ReleaseStep.find({ releaseId: release._id }).sort({ position: 1, createdAt: 1 });
  await Promise.all(
    remaining.map((s, idx) => {
      if (s.position !== idx + 1) {
        s.position = idx + 1;
        return s.save();
      }
      return null;
    })
  );

  await recordAudit({
    workspaceId: release.workspaceId,
    actor: req.user,
    entityType: 'STEP',
    entityId: step._id,
    releaseId: release._id,
    action: 'STEP_DELETED',
    summary: `Removed Step ${step.position}: ${step.title}`,
  });

  const result = await recomputeAndPersistAnalysis(release._id, req.user);
  res.json({ ok: true, analysis: result.analysis, status: result.release.status });
});

export const reorderSteps = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id, ['OWNER', 'EDITOR']);
  const { orderedStepIds } = req.body;

  const uniqueIds = new Set(orderedStepIds.map(String));
  if (uniqueIds.size !== orderedStepIds.length) {
    throw new AppError(400, 'DUPLICATE_STEP_IDS', 'Reorder payload contains duplicate step IDs.');
  }

  const steps = await ReleaseStep.find({ releaseId: release._id });
  if (steps.length !== orderedStepIds.length) {
    throw new AppError(400, 'STEP_COUNT_MISMATCH', 'Reorder list must include every step in the release.');
  }

  const stepMap = new Map(steps.map((s) => [String(s._id), s]));
  for (const id of orderedStepIds) {
    if (!stepMap.has(String(id))) {
      throw new AppError(400, 'INVALID_STEP_ID', 'Reorder payload contains a step not belonging to this release.');
    }
  }

  await Promise.all(
    orderedStepIds.map((id, idx) => {
      const s = stepMap.get(String(id));
      s.position = idx + 1;
      return s.save();
    })
  );

  await recordAudit({
    workspaceId: release.workspaceId,
    actor: req.user,
    entityType: 'RELEASE',
    entityId: release._id,
    releaseId: release._id,
    action: 'STEP_REORDERED',
    summary: `Reordered ${orderedStepIds.length} steps`,
    metadata: { orderedStepIds },
  });

  const result = await recomputeAndPersistAnalysis(release._id, req.user);
  const updated = await ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean();
  res.json({ steps: updated, analysis: result.analysis, status: result.release.status });
});
