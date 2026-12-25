import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User, Workspace, Service, Release, ReleaseStep, Evidence } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function setAuthCookie(res, token) {
  const sameSite = process.env.COOKIE_SAME_SITE || (process.env.VERCEL ? 'lax' : env.isProd ? 'none' : 'lax');
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  const sameSite = process.env.COOKIE_SAME_SITE || (process.env.VERCEL ? 'lax' : env.isProd ? 'none' : 'lax');
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite,
    path: '/',
  });
}

function extractToken(req) {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Session expired or invalid. Please sign in again.');
  }

  if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists.');
  }

  req.user = user;
  next();
});

export function ensureValidObjectId(id, label = 'resource') {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'INVALID_ID', `Malformed ${label} ID.`);
  }
}

export async function assertWorkspaceMember(workspaceId, userId, allowedRoles = null) {
  ensureValidObjectId(workspaceId, 'workspace');
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
  }

  const membership = workspace.members.find((m) => String(m.userId) === String(userId));
  if (!membership) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this workspace.');
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new AppError(403, 'INSUFFICIENT_ROLE', 'Your workspace role does not permit this action.');
  }

  return { workspace, role: membership.role };
}

export const requireWorkspaceMember = (paramName = 'workspaceId', allowedRoles = null) =>
  asyncHandler(async (req, _res, next) => {
    const workspaceId = req.params[paramName];
    const { workspace, role } = await assertWorkspaceMember(workspaceId, req.user._id, allowedRoles);
    req.workspace = workspace;
    req.workspaceRole = role;
    next();
  });

export const requireWorkspaceRole = (...roles) =>
  asyncHandler(async (req, _res, next) => {
    if (!req.workspaceRole || !roles.includes(req.workspaceRole)) {
      throw new AppError(403, 'INSUFFICIENT_ROLE', 'Your workspace role does not permit this action.');
    }
    next();
  });

export async function loadServiceWithAuth(serviceId, userId, allowedRoles = null) {
  ensureValidObjectId(serviceId, 'service');
  const service = await Service.findById(serviceId);
  if (!service) throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  const { workspace, role } = await assertWorkspaceMember(service.workspaceId, userId, allowedRoles);
  return { service, workspace, role };
}

export async function loadReleaseWithAuth(releaseId, userId, allowedRoles = null) {
  ensureValidObjectId(releaseId, 'release');
  const release = await Release.findById(releaseId);
  if (!release) throw new AppError(404, 'RELEASE_NOT_FOUND', 'Release not found.');
  const { workspace, role } = await assertWorkspaceMember(release.workspaceId, userId, allowedRoles);
  return { release, workspace, role };
}

export async function loadStepWithAuth(stepId, userId, allowedRoles = null) {
  ensureValidObjectId(stepId, 'step');
  const step = await ReleaseStep.findById(stepId);
  if (!step) throw new AppError(404, 'STEP_NOT_FOUND', 'Release step not found.');
  const { release, workspace, role } = await loadReleaseWithAuth(step.releaseId, userId, allowedRoles);
  return { step, release, workspace, role };
}

export async function loadEvidenceWithAuth(evidenceId, userId, allowedRoles = null) {
  ensureValidObjectId(evidenceId, 'evidence');
  const evidence = await Evidence.findById(evidenceId);
  if (!evidence) throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence record not found.');
  const { workspace, role } = await assertWorkspaceMember(evidence.workspaceId, userId, allowedRoles);
  return { evidence, workspace, role };
}
