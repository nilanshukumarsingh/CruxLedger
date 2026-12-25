import React, { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { EVIDENCE_TYPES } from '../utils/format.js';

export function EvidenceModal({ open, onClose, onSave, step }) {
  const [form, setForm] = useState({
    type: 'TEST',
    title: '',
    description: '',
    reference: '',
    verifiedBy: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setForm({ type: 'TEST', title: '', description: '', reference: '', verifiedBy: '' });
    }
  }, [open, step]);

  if (!open || !step) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(step._id, form);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || err?.message || 'Failed to attach evidence.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl bg-charcoal border border-border panel-bevel animate-panel-in overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-bone">Attach Evidence</h2>
            <p className="text-xs font-mono text-steel mt-0.5">
              Step {step.position}: {step.title}
            </p>
          </div>
          <button onClick={onClose} className="text-steel hover:text-bone" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Evidence Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs font-mono text-bone focus:border-lime focus:outline-none"
              >
                {EVIDENCE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Verified By</label>
              <input
                value={form.verifiedBy}
                onChange={(e) => setForm({ ...form, verifiedBy: e.target.value })}
                placeholder="Defaults to your name"
                className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-steel mb-1">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Backup restore drill passed on staging"
              className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-steel mb-1">Reference (URL, runbook, or artifact)</label>
            <input
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="ci://builds/4821 or runbook://restore-orders.md"
              className="w-full rounded bg-surface border border-border px-3 py-2 text-xs font-mono text-bone focus:border-lime focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-steel mb-1">Notes / Summary</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short summary of what was verified..."
              className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-border text-sm text-steel hover:text-bone"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim disabled:opacity-60"
            >
              {saving ? 'Attaching...' : 'Attach Evidence'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
