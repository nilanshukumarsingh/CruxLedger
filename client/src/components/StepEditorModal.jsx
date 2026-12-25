import React, { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { STEP_DOMAINS, STEP_EFFECTS, REVERSIBILITY_CLASSES } from '../utils/format.js';

const EMPTY = {
  title: '',
  description: '',
  domain: 'APPLICATION',
  effect: 'CREATES_STATE',
  reversibility: 'REVERSIBLE',
  oldVersionCompatible: true,
  dependsOn: [],
  reverseAction: '',
  compensationAction: '',
  estimatedRecoveryMinutes: '',
  evidenceRequired: false,
  notes: '',
};

export function StepEditorModal({ open, onClose, onSave, step = null, allSteps = [] }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (step) {
      setForm({
        title: step.title || '',
        description: step.description || '',
        domain: step.domain || 'APPLICATION',
        effect: step.effect || 'CREATES_STATE',
        reversibility: step.reversibility || 'UNKNOWN',
        oldVersionCompatible: Boolean(step.oldVersionCompatible),
        dependsOn: (step.dependsOn || []).map(String),
        reverseAction: step.reverseAction || '',
        compensationAction: step.compensationAction || '',
        estimatedRecoveryMinutes:
          step.estimatedRecoveryMinutes == null ? '' : String(step.estimatedRecoveryMinutes),
        evidenceRequired: Boolean(step.evidenceRequired),
        notes: step.notes || '',
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, step]);

  if (!open) return null;

  const toggleDep = (id) => {
    setForm((prev) => ({
      ...prev,
      dependsOn: prev.dependsOn.includes(id)
        ? prev.dependsOn.filter((d) => d !== id)
        : [...prev.dependsOn, id],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        estimatedRecoveryMinutes:
          form.estimatedRecoveryMinutes === '' ? null : Number(form.estimatedRecoveryMinutes),
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || err?.message || 'Failed to save step.');
    } finally {
      setSaving(false);
    }
  };

  const candidateDeps = allSteps.filter((s) => !step || String(s._id) !== String(step._id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-2xl bg-charcoal border border-border panel-bevel animate-panel-in overflow-hidden my-8">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-bone">
            {step ? `Edit Step ${step.position}` : 'Add Release Step'}
          </h2>
          <button onClick={onClose} className="text-steel hover:text-bone" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-mono uppercase text-steel mb-1">Step Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Drop legacy pricing column"
              className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-steel mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain what state changes during this step..."
              className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Domain</label>
              <select
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs font-mono text-bone focus:border-lime focus:outline-none"
              >
                {STEP_DOMAINS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">State Effect</label>
              <select
                value={form.effect}
                onChange={(e) => setForm({ ...form, effect: e.target.value })}
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs font-mono text-bone focus:border-lime focus:outline-none"
              >
                {STEP_EFFECTS.map((ef) => (
                  <option key={ef} value={ef}>{ef}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Reversibility</label>
              <select
                value={form.reversibility}
                onChange={(e) => setForm({ ...form, reversibility: e.target.value })}
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs font-mono text-bone focus:border-lime focus:outline-none"
              >
                {REVERSIBILITY_CLASSES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-surface border border-border cursor-pointer hover:border-lime/30 transition">
              <input
                type="checkbox"
                checked={form.oldVersionCompatible}
                onChange={(e) => setForm({ ...form, oldVersionCompatible: e.target.checked })}
                className="mt-0.5 accent-[#C6F135]"
              />
              <div>
                <div className="text-xs font-medium text-bone">Old version compatible?</div>
                <div className="text-[11px] text-steel mt-0.5">
                  Uncheck if the previous app binary cannot safely run after this step.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-surface border border-border cursor-pointer hover:border-lime/30 transition">
              <input
                type="checkbox"
                checked={form.evidenceRequired}
                onChange={(e) => setForm({ ...form, evidenceRequired: e.target.checked })}
                className="mt-0.5 accent-[#C6F135]"
              />
              <div>
                <div className="text-xs font-medium text-bone">Require verification evidence</div>
                <div className="text-[11px] text-steel mt-0.5">
                  Blocks release verdict until at least one evidence artifact is attached.
                </div>
              </div>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Reversal Action</label>
              <textarea
                rows={2}
                value={form.reverseAction}
                onChange={(e) => setForm({ ...form, reverseAction: e.target.value })}
                placeholder="How to undo this step cleanly..."
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs text-bone focus:border-lime focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Compensation Action</label>
              <textarea
                rows={2}
                value={form.compensationAction}
                onChange={(e) => setForm({ ...form, compensationAction: e.target.value })}
                placeholder="Business-level compensating repair..."
                className="w-full rounded bg-surface border border-border px-3 py-2 text-xs text-bone focus:border-lime focus:outline-none"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Est. Recovery Minutes</label>
              <input
                type="number"
                min={0}
                value={form.estimatedRecoveryMinutes}
                onChange={(e) => setForm({ ...form, estimatedRecoveryMinutes: e.target.value })}
                placeholder="15"
                className="w-full rounded bg-surface border border-border px-3 py-2 text-sm font-mono text-bone focus:border-lime focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1">Notes</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional operational note..."
                className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
              />
            </div>
          </div>

          {candidateDeps.length > 0 && (
            <div>
              <label className="block text-xs font-mono uppercase text-steel mb-1.5">
                Depends On (DAG prerequisites)
              </label>
              <div className="flex flex-wrap gap-2">
                {candidateDeps.map((s) => {
                  const id = String(s._id);
                  const active = form.dependsOn.includes(id);
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => toggleDep(id)}
                      className={`px-2.5 py-1 rounded text-xs font-mono border transition ${
                        active
                          ? 'bg-lime/15 border-lime/50 text-lime'
                          : 'bg-surface border-border text-steel hover:text-bone'
                      }`}
                    >
                      {active ? '✓ ' : ''}#{s.position} {s.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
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
              {saving ? 'Saving...' : step ? 'Save Changes' : 'Add Step'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
