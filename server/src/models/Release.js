import mongoose from 'mongoose';

const warningSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    stepId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReleaseStep', default: null },
    stepPosition: { type: Number, default: null },
    stepTitle: { type: String, default: null },
    severity: { type: String, enum: ['BLOCKING', 'WARNING', 'INFO'], default: 'BLOCKING' },
    message: { type: String, required: true },
  },
  { _id: false }
);

const analysisSchema = new mongoose.Schema(
  {
    verdict: { type: String, enum: ['READY', 'BLOCKED'], default: 'BLOCKED' },
    rollbackFrontierStepId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReleaseStep', default: null },
    criticalCruxStepId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReleaseStep', default: null },
    evidenceCoverage: { type: Number, default: 100, min: 0, max: 100 },
    recoveryMode: {
      type: String,
      enum: ['ROLLBACK', 'COMPENSATE', 'FIX_FORWARD', 'UNKNOWN'],
      default: 'ROLLBACK',
    },
    hasIrreversibleSteps: { type: Boolean, default: false },
    unprovenClaimsCount: { type: Number, default: 0 },
    totalSteps: { type: Number, default: 0 },
    safeStepsCount: { type: Number, default: 0 },
    warnings: { type: [warningSchema], default: [] },
    analyzedAt: { type: Date, default: null },
  },
  { _id: false }
);

const releaseSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    releaseKey: { type: String, required: true, uppercase: true, trim: true, maxlength: 40 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1200 },
    fromVersion: { type: String, required: true, trim: true, maxlength: 60 },
    toVersion: { type: String, required: true, trim: true, maxlength: 60 },
    environment: { type: String, default: 'production', trim: true, maxlength: 40 },
    status: {
      type: String,
      enum: ['DRAFT', 'BLOCKED', 'READY', 'IN_PROGRESS', 'COMPLETED', 'ABORTED'],
      default: 'DRAFT',
    },
    analysis: { type: analysisSchema, default: () => ({}) },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

releaseSchema.index({ workspaceId: 1, releaseKey: 1 }, { unique: true });

export const Release = mongoose.model('Release', releaseSchema);
