import { AuditEvent } from '../models/index.js';

export async function recordAudit({
  workspaceId,
  actor = null,
  entityType,
  entityId,
  releaseId = null,
  action,
  summary = '',
  metadata = {},
}) {
  try {
    return await AuditEvent.create({
      workspaceId,
      actorId: actor?._id || actor?.id || null,
      actorName: actor?.name || 'System',
      entityType,
      entityId,
      releaseId,
      action,
      summary,
      metadata,
    });
  } catch (err) {
    // Do not break primary writes if audit logging encounters a non-fatal error in edge cases
    console.error('Audit logging failed:', err.message);
    return null;
  }
}
