import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    entityType: {
      type: String,
      enum: ['WORKSPACE', 'SERVICE', 'RELEASE', 'STEP', 'EVIDENCE'],
      required: true,
    },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    releaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Release', default: null, index: true },
    action: { type: String, required: true },
    summary: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditEventSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditEventSchema.index({ releaseId: 1, createdAt: -1 });

export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
