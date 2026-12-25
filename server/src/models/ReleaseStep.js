import mongoose from 'mongoose';

export const STEP_DOMAINS = [
  'APPLICATION',
  'DATABASE',
  'DATA',
  'CONFIG',
  'QUEUE',
  'CACHE',
  'FEATURE_FLAG',
  'EXTERNAL_EFFECT',
  'INFRASTRUCTURE',
  'OTHER',
];

export const STEP_EFFECTS = [
  'NO_STATE_CHANGE',
  'CREATES_STATE',
  'MUTATES_EXISTING_STATE',
  'DESTROYS_STATE',
  'EXTERNAL_SIDE_EFFECT',
];

export const REVERSIBILITY_CLASSES = [
  'REVERSIBLE',
  'COMPENSATABLE',
  'FORWARD_ONLY',
  'IRREVERSIBLE',
  'UNKNOWN',
];

const releaseStepSchema = new mongoose.Schema(
  {
    releaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Release', required: true, index: true },
    position: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1200 },
    domain: { type: String, enum: STEP_DOMAINS, required: true, default: 'APPLICATION' },
    effect: { type: String, enum: STEP_EFFECTS, required: true, default: 'CREATES_STATE' },
    reversibility: { type: String, enum: REVERSIBILITY_CLASSES, required: true, default: 'UNKNOWN' },
    oldVersionCompatible: { type: Boolean, required: true, default: true },
    dependsOn: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ReleaseStep' }], default: [] },
    reverseAction: { type: String, default: '', trim: true, maxlength: 600 },
    compensationAction: { type: String, default: '', trim: true, maxlength: 600 },
    estimatedRecoveryMinutes: { type: Number, default: null, min: 0 },
    evidenceRequired: { type: Boolean, default: false },
    evidenceIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Evidence' }], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

releaseStepSchema.index({ releaseId: 1, position: 1 });

export const ReleaseStep = mongoose.model('ReleaseStep', releaseStepSchema);
