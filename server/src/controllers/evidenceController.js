import { Evidence, ReleaseStep } from '../models/index.js';
import { asyncHandler } from '../utils/errors.js';
import { loadStepWithAuth, loadEvidenceWithAuth } from '../middleware/auth.js';
import { recomputeAndPersistAnalysis } from '../services/analysisService.js';
import { recordAudit } from '../services/auditService.js';

export const addEvidence = asyncHandler(async (req, res) => {
  const { step, release } = await loadStepWithAuth(req.params.stepId, req.user._id, ['OWNER', 'EDITOR']);

  const evidence = await Evidence.create({
    workspaceId: release.workspaceId,
    releaseId: release._id,
    stepId: step._id,
    type: req.body.type,
    title: req.body.title,
    description: req.body.description,
    reference: req.body.reference,
    verifiedBy: req.body.verifiedBy || req.user.name,
    verifiedAt: req.body.verifiedAt ? new Date(req.body.verifiedAt) : new Date(),
  });

  await ReleaseStep.updateOne({ _id: step._id }, { $addToSet: { evidenceIds: evidence._id } });

  await recordAudit({
    workspaceId: release.workspaceId,
    actor: req.user,
    entityType: 'EVIDENCE',
    entityId: evidence._id,
    releaseId: release._id,
    action: 'EVIDENCE_ADDED',
    summary: `Attached ${evidence.type} evidence "${evidence.title}" to Step ${step.position}`,
    metadata: { stepId: String(step._id), type: evidence.type, title: evidence.title },
  });

  const result = await recomputeAndPersistAnalysis(release._id, req.user);
  res.status(201).json({ evidence, analysis: result.analysis, status: result.release.status });
});

export const deleteEvidence = asyncHandler(async (req, res) => {
  const { evidence } = await loadEvidenceWithAuth(req.params.evidenceId, req.user._id, ['OWNER', 'EDITOR']);

  await Promise.all([
    ReleaseStep.updateOne({ _id: evidence.stepId }, { $pull: { evidenceIds: evidence._id } }),
    Evidence.deleteOne({ _id: evidence._id }),
  ]);

  await recordAudit({
    workspaceId: evidence.workspaceId,
    actor: req.user,
    entityType: 'EVIDENCE',
    entityId: evidence._id,
    releaseId: evidence.releaseId,
    action: 'EVIDENCE_REMOVED',
    summary: `Removed ${evidence.type} evidence "${evidence.title}"`,
    metadata: { stepId: String(evidence.stepId), type: evidence.type, title: evidence.title },
  });

  const result = await recomputeAndPersistAnalysis(evidence.releaseId, req.user);
  res.json({ ok: true, analysis: result.analysis, status: result.release.status });
});
