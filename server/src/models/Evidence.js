import mongoose from 'mongoose';

export const EVIDENCE_TYPES = [
  'TEST',
  'RUNBOOK',
  'SCREENSHOT',
  'COMMAND_OUTPUT',
  'REVIEW',
  'SIMULATION',
  'BACKUP',
  'OTHER',
];

const evidenceSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    releaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Release', required: true, index: true },
    stepId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReleaseStep', required: true, index: true },
    type: { type: String, enum: EVIDENCE_TYPES, required: true, default: 'TEST' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    reference: { type: String, default: '', trim: true, maxlength: 500 },
    verifiedBy: { type: String, default: '', trim: true, maxlength: 120 },
    verifiedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Evidence = mongoose.model('Evidence', evidenceSchema);
