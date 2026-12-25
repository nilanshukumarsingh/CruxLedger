import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  updateReleaseSchema,
  createStepSchema,
  updateStepSchema,
  reorderStepsSchema,
  createEvidenceSchema,
} from '../validators/schemas.js';
import {
  getRelease,
  updateRelease,
  deleteRelease,
  analyzeReleaseEndpoint,
  getRecoveryPlan,
  getReleaseAudit,
} from '../controllers/releaseController.js';
import { createStep, updateStep, deleteStep, reorderSteps } from '../controllers/stepController.js';
import { addEvidence, deleteEvidence } from '../controllers/evidenceController.js';

const router = Router();

// Releases
router.get('/releases/:releaseId', requireAuth, getRelease);
router.patch('/releases/:releaseId', requireAuth, validateBody(updateReleaseSchema), updateRelease);
router.delete('/releases/:releaseId', requireAuth, deleteRelease);
router.post('/releases/:releaseId/analyze', requireAuth, analyzeReleaseEndpoint);
router.get('/releases/:releaseId/recovery-plan', requireAuth, getRecoveryPlan);
router.get('/releases/:releaseId/audit', requireAuth, getReleaseAudit);

// Steps
router.post('/releases/:releaseId/steps', requireAuth, validateBody(createStepSchema), createStep);
router.post('/releases/:releaseId/steps/reorder', requireAuth, validateBody(reorderStepsSchema), reorderSteps);
router.patch('/steps/:stepId', requireAuth, validateBody(updateStepSchema), updateStep);
router.delete('/steps/:stepId', requireAuth, deleteStep);

// Evidence
router.post('/steps/:stepId/evidence', requireAuth, validateBody(createEvidenceSchema), addEvidence);
router.delete('/evidence/:evidenceId', requireAuth, deleteEvidence);

export default router;
