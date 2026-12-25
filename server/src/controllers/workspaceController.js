import { Service, Release, ReleaseStep, Evidence } from '../models/index.js';
import { asyncHandler } from '../utils/errors.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const workspaceId = req.workspace._id;

  const [services, releases] = await Promise.all([
    Service.find({ workspaceId }).lean(),
    Release.find({ workspaceId }).sort({ releaseKey: -1, updatedAt: -1 }).lean(),
  ]);

  const serviceById = new Map(services.map((s) => [String(s._id), s]));

  const activeReleases = releases.filter((r) => !['COMPLETED', 'ABORTED'].includes(r.status));
  const blockedReleases = releases.filter(
    (r) => r.status === 'BLOCKED' || r.analysis?.verdict === 'BLOCKED'
  );

  const releaseIds = releases.map((r) => r._id);
  const [requiredSteps, evidenceRecords] = await Promise.all([
    ReleaseStep.find({ releaseId: { $in: releaseIds }, evidenceRequired: true }).lean(),
    Evidence.find({ workspaceId }).lean(),
  ]);

  const stepsWithEvidence = new Set(evidenceRecords.map((e) => String(e.stepId)));
  const unprovenRecoveryClaims = requiredSteps.filter((s) => !stepsWithEvidence.has(String(s._id))).length;
  const releasesWithIrreversibleSteps = releases.filter((r) => r.analysis?.hasIrreversibleSteps).length;

  const recentReleases = releases.slice(0, 12).map((r) => {
    const svc = serviceById.get(String(r.serviceId));
    return {
      ...r,
      serviceName: svc?.name || 'Unknown Service',
      serviceSlug: svc?.slug || '',
      serviceCriticality: svc?.criticality || 'MEDIUM',
    };
  });

  res.json({
    workspace: {
      id: String(req.workspace._id),
      name: req.workspace.name,
      slug: req.workspace.slug,
      role: req.workspaceRole,
      memberCount: req.workspace.members.length,
    },
    metrics: {
      activeReleases: activeReleases.length,
      blockedReleases: blockedReleases.length,
      unprovenRecoveryClaims,
      releasesWithIrreversibleSteps,
      totalServices: services.length,
      totalReleases: releases.length,
    },
    recentReleases,
  });
});
