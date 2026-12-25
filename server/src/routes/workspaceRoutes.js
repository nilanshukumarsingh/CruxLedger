import { Router } from 'express';
import { requireAuth, requireWorkspaceMember } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema, createReleaseSchema } from '../validators/schemas.js';
import { getDashboard } from '../controllers/workspaceController.js';
import { listServices, createService, getService, updateService } from '../controllers/serviceController.js';
import { listServiceReleases, createRelease } from '../controllers/releaseController.js';

const router = Router();

// Workspace-scoped routes
router.get('/workspaces/:workspaceId/dashboard', requireAuth, requireWorkspaceMember('workspaceId'), getDashboard);
router.get('/workspaces/:workspaceId/services', requireAuth, requireWorkspaceMember('workspaceId'), listServices);
router.post(
  '/workspaces/:workspaceId/services',
  requireAuth,
  requireWorkspaceMember('workspaceId', ['OWNER', 'EDITOR']),
  validateBody(createServiceSchema),
  createService
);

// Service-scoped routes (workspace membership resolved server-side)
router.get('/services/:serviceId', requireAuth, getService);
router.patch('/services/:serviceId', requireAuth, validateBody(updateServiceSchema), updateService);
router.get('/services/:serviceId/releases', requireAuth, listServiceReleases);
router.post('/services/:serviceId/releases', requireAuth, validateBody(createReleaseSchema), createRelease);

export default router;
