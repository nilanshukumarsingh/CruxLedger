import { Release, ReleaseStep, Evidence, AuditEvent, Service } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { loadServiceWithAuth, loadReleaseWithAuth } from '../middleware/auth.js';
import { recomputeAndPersistAnalysis } from '../services/analysisService.js';
import { analyzeRelease, generateRecoveryPlan } from '../services/reversibilityEngine.js';
import { recordAudit } from '../services/auditService.js';

export const listServiceReleases = asyncHandler(async (req, res) => {
  const { service } = await loadServiceWithAuth(req.params.serviceId, req.user._id);
  const releases = await Release.find({ serviceId: service._id }).sort({ createdAt: -1 }).lean();
  res.json({ releases });
});

export const createRelease = asyncHandler(async (req, res) => {
  const { service } = await loadServiceWithAuth(req.params.serviceId, req.user._id, ['OWNER', 'EDITOR']);
  const releaseKey = req.body.releaseKey.toUpperCase();

  const existing = await Release.exists({ workspaceId: service.workspaceId, releaseKey });
  if (existing) {
    throw new AppError(409, 'DUPLICATE_RELEASE_KEY', `Release key "${releaseKey}" already exists in this workspace.`);
  }

  const release = await Release.create({
    workspaceId: service.workspaceId,
    serviceId: service._id,
    releaseKey,
    title: req.body.title,
    description: req.body.description,
    fromVersion: req.body.fromVersion,
    toVersion: req.body.toVersion,
    environment: req.body.environment,
    status: 'DRAFT',
    createdBy: req.user._id,
  });

  await recordAudit({
    workspaceId: service.workspaceId,
    actor: req.user,
    entityType: 'RELEASE',
    entityId: release._id,
    releaseId: release._id,
    action: 'RELEASE_CREATED',
    summary: `Created release ${release.releaseKey}: ${release.fromVersion} → ${release.toVersion}`,
    metadata: { releaseKey: release.releaseKey, fromVersion: release.fromVersion, toVersion: release.toVersion },
  });

  await recomputeAndPersistAnalysis(release._id, req.user);
  const fresh = await Release.findById(release._id).lean();
  res.status(201).json({ release: fresh });
});

export const getRelease = asyncHandler(async (req, res) => {
  const { release, role } = await loadReleaseWithAuth(req.params.releaseId, req.user._id);
  const [service, steps, evidence] = await Promise.all([
    Service.findById(release.serviceId).lean(),
    ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean(),
    Evidence.find({ releaseId: release._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const liveAnalysis = analyzeRelease(steps, evidence);

  const evidenceByStep = new Map();
  for (const ev of evidence) {
    const sid = String(ev.stepId);
    if (!evidenceByStep.has(sid)) evidenceByStep.set(sid, []);
    evidenceByStep.get(sid).push(ev);
  }

  const enrichedSteps = steps.map((s) => ({
    ...s,
    evidence: evidenceByStep.get(String(s._id)) || [],
    state: liveAnalysis.stepStates?.[String(s._id)] || { zone: 'BEFORE_FRONTIER', inheritedConstraint: false },
  }));

  res.json({
    release: {
      ...release.toObject(),
      analysis: {
        ...release.analysis?.toObject?.(),
        ...liveAnalysis,
      },
    },
    service,
    role,
    steps: enrichedSteps,
    evidence,
  });
});

export const updateRelease = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id, ['OWNER', 'EDITOR']);
  const prevStatus = release.status;

  Object.assign(release, req.body);
  await release.save();

  if (req.body.status && req.body.status !== prevStatus) {
    await recordAudit({
      workspaceId: release.workspaceId,
      actor: req.user,
      entityType: 'RELEASE',
      entityId: release._id,
      releaseId: release._id,
      action: 'RELEASE_STATUS_CHANGED',
      summary: `Status changed ${prevStatus} → ${release.status}`,
      metadata: { before: prevStatus, after: release.status },
    });
  }

  res.json({ release });
});

export const deleteRelease = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id, ['OWNER', 'EDITOR']);
  await Promise.all([
    Evidence.deleteMany({ releaseId: release._id }),
    ReleaseStep.deleteMany({ releaseId: release._id }),
    AuditEvent.deleteMany({ releaseId: release._id }),
    Release.deleteOne({ _id: release._id }),
  ]);
  res.json({ ok: true });
});

export const analyzeReleaseEndpoint = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id, ['OWNER', 'EDITOR', 'VIEWER']);
  const result = await recomputeAndPersistAnalysis(release._id, req.user, { forceAudit: true });
  res.json({
    analysis: result.analysis,
    verdict: result.analysis.verdict,
    status: result.release.status,
    stepStates: result.stepStates,
    orderedStepIds: result.orderedStepIds,
  });
});

export const getRecoveryPlan = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id);
  const [service, steps, evidence] = await Promise.all([
    Service.findById(release.serviceId).lean(),
    ReleaseStep.find({ releaseId: release._id }).sort({ position: 1 }).lean(),
    Evidence.find({ releaseId: release._id }).lean(),
  ]);

  const analysis = analyzeRelease(steps, evidence);
  const plan = generateRecoveryPlan(release, steps, evidence, analysis);
  res.json({ service, plan });
});

export const getReleaseAudit = asyncHandler(async (req, res) => {
  const { release } = await loadReleaseWithAuth(req.params.releaseId, req.user._id);
  const events = await AuditEvent.find({ releaseId: release._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ events });
});
