import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    owner: { type: String, default: 'Platform Team', trim: true, maxlength: 120 },
    criticality: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
    currentVersion: { type: String, required: true, trim: true, maxlength: 60 },
    runtime: { type: String, default: 'Node.js', trim: true, maxlength: 80 },
    dataStores: { type: [String], default: [] },
  },
  { timestamps: true }
);

serviceSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });

export const Service = mongoose.model('Service', serviceSchema);
