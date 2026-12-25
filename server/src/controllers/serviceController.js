import { Service, Release } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { loadServiceWithAuth } from '../middleware/auth.js';

export const listServices = asyncHandler(async (req, res) => {
  const workspaceId = req.workspace._id;
  const [services, releases] = await Promise.all([
    Service.find({ workspaceId }).sort({ createdAt: -1 }).lean(),
    Release.find({ workspaceId }).select('serviceId status analysis.verdict releaseKey').lean(),
  ]);

  const statsByService = new Map();
  for (const r of releases) {
    const sid = String(r.serviceId);
    const curr = statsByService.get(sid) || { activeReleases: 0, blockedReleases: 0, totalReleases: 0 };
    curr.totalReleases += 1;
    if (!['COMPLETED', 'ABORTED'].includes(r.status)) curr.activeReleases += 1;
    if (r.status === 'BLOCKED' || r.analysis?.verdict === 'BLOCKED') curr.blockedReleases += 1;
    statsByService.set(sid, curr);
  }

  res.json({
    services: services.map((s) => ({
      ...s,
      ...(statsByService.get(String(s._id)) || { activeReleases: 0, blockedReleases: 0, totalReleases: 0 }),
    })),
  });
});

export const createService = asyncHandler(async (req, res) => {
  const workspaceId = req.workspace._id;
  const slug = slugify(req.body.name);
  if (!slug) {
    throw new AppError(400, 'INVALID_NAME', 'Service name must contain alphanumeric characters.');
  }

  const exists = await Service.exists({ workspaceId, slug });
  if (exists) {
    throw new AppError(409, 'SERVICE_EXISTS', `A service named "${req.body.name}" already exists in this workspace.`);
  }

  const service = await Service.create({
    workspaceId,
    slug,
    ...req.body,
  });

  res.status(201).json({ service });
});

export const getService = asyncHandler(async (req, res) => {
  const { service, role } = await loadServiceWithAuth(req.params.serviceId, req.user._id);
  const releases = await Release.find({ serviceId: service._id }).sort({ createdAt: -1 }).lean();
  res.json({ service, role, releases });
});

export const updateService = asyncHandler(async (req, res) => {
  const { service } = await loadServiceWithAuth(req.params.serviceId, req.user._id, ['OWNER', 'EDITOR']);

  if (req.body.name) {
    const newSlug = slugify(req.body.name);
    if (newSlug && newSlug !== service.slug) {
      const conflict = await Service.exists({ workspaceId: service.workspaceId, slug: newSlug, _id: { $ne: service._id } });
      if (conflict) {
        throw new AppError(409, 'SERVICE_EXISTS', `A service with slug "${newSlug}" already exists.`);
      }
      service.slug = newSlug;
    }
  }

  Object.assign(service, req.body);
  await service.save();
  res.json({ service });
});
