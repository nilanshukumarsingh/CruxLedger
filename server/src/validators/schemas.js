import { z } from 'zod';
import { STEP_DOMAINS, STEP_EFFECTS, REVERSIBILITY_CLASSES, EVIDENCE_TYPES } from '../models/index.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ObjectId format.');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  workspaceName: z.string().trim().min(2).max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required.').max(100),
  description: z.string().trim().max(600).optional().default(''),
  owner: z.string().trim().min(1).max(120).optional().default('Platform Team'),
  criticality: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
  currentVersion: z.string().trim().min(1, 'Current version is required.').max(60),
  runtime: z.string().trim().max(80).optional().default('Node.js'),
  dataStores: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
});

export const updateServiceSchema = createServiceSchema.partial();

export const createReleaseSchema = z.object({
  releaseKey: z
    .string()
    .trim()
    .min(2, 'Release key is required.')
    .max(40)
    .regex(/^[A-Za-z0-9._-]+$/, 'Release key may only contain letters, numbers, dots, underscores, and hyphens.'),
  title: z.string().trim().min(2, 'Release title is required.').max(160),
  description: z.string().trim().max(1200).optional().default(''),
  fromVersion: z.string().trim().min(1, 'Source version is required.').max(60),
  toVersion: z.string().trim().min(1, 'Target version is required.').max(60),
  environment: z.string().trim().min(1).max(40).optional().default('production'),
});

export const updateReleaseSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1200).optional(),
  fromVersion: z.string().trim().min(1).max(60).optional(),
  toVersion: z.string().trim().min(1).max(60).optional(),
  environment: z.string().trim().min(1).max(40).optional(),
  status: z.enum(['DRAFT', 'BLOCKED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'ABORTED']).optional(),
});

export const createStepSchema = z.object({
  position: z.number().int().min(1).optional(),
  title: z.string().trim().min(2, 'Step title is required.').max(160),
  description: z.string().trim().max(1200).optional().default(''),
  domain: z.enum(STEP_DOMAINS).default('APPLICATION'),
  effect: z.enum(STEP_EFFECTS).default('CREATES_STATE'),
  reversibility: z.enum(REVERSIBILITY_CLASSES).default('UNKNOWN'),
  oldVersionCompatible: z.boolean().default(true),
  dependsOn: z.array(objectIdSchema).optional().default([]),
  reverseAction: z.string().trim().max(600).optional().default(''),
  compensationAction: z.string().trim().max(600).optional().default(''),
  estimatedRecoveryMinutes: z.number().min(0).max(10080).nullable().optional().default(null),
  evidenceRequired: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const updateStepSchema = createStepSchema.partial();

export const reorderStepsSchema = z.object({
  orderedStepIds: z.array(objectIdSchema).min(1, 'orderedStepIds must be a non-empty array.'),
});

export const createEvidenceSchema = z.object({
  type: z.enum(EVIDENCE_TYPES).default('TEST'),
  title: z.string().trim().min(2, 'Evidence title is required.').max(160),
  description: z.string().trim().max(1000).optional().default(''),
  reference: z.string().trim().max(500).optional().default(''),
  verifiedBy: z.string().trim().max(120).optional().default(''),
  verifiedAt: z.string().datetime().optional(),
});
