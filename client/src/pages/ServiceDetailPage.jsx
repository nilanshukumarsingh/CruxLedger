import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, ArrowRight, X, Database } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.jsx';
import { CriticalityBadge, VerdictBadge, RecoveryModeBadge } from '../components/Badges.jsx';
import { api, getApiError } from '../api/client.js';
import { formatDateTime } from '../utils/format.js';

export function ServiceDetailPage() {
  const { serviceId } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [releases, setReleases] = useState([]);
  const [role, setRole] = useState('VIEWER');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    releaseKey: '',
    title: '',
    description: '',
    fromVersion: '',
    toVersion: '',
    environment: 'production',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/services/${serviceId}`);
      setService(data.service);
      setReleases(data.releases || []);
      setRole(data.role);
      setForm((prev) => ({
        ...prev,
        fromVersion: prev.fromVersion || data.service?.currentVersion || '',
      }));
    } catch (err) {
      setError(getApiError(err, 'Failed to load service.'));
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateRelease = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const { data } = await api.post(`/services/${serviceId}/releases`, form);
      setShowModal(false);
      navigate(`/releases/${data.release._id}`);
    } catch (err) {
      setFormError(getApiError(err, 'Failed to create release.'));
    } finally {
      setSaving(false);
    }
  };

  const canEdit = role === 'OWNER' || role === 'EDITOR';

  return (
    <AppLayout>
      <Link to="/services" className="inline-flex items-center gap-1.5 text-xs font-mono text-steel hover:text-lime mb-4 transition">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Services
      </Link>

      {loading ? (
        <div className="rounded-xl bg-charcoal border border-border p-12 text-center font-mono text-sm text-steel">
          Loading service...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-vermilion/40 bg-vermilion/10 p-6 text-sm text-vermilion">{error}</div>
      ) : (
        <>
          <div className="rounded-2xl bg-charcoal border border-border panel-bevel p-6 mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-mono font-bold text-bone">{service.name}</h1>
                <CriticalityBadge value={service.criticality} />
              </div>
              <p className="text-sm text-steel mt-2 max-w-2xl">
                {service.description || 'No description provided.'}
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs font-mono text-steel">
                <span>Current: <strong className="text-bone">{service.currentVersion}</strong></span>
                <span>Owner: <strong className="text-bone">{service.owner}</strong></span>
                <span>Runtime: <strong className="text-bone">{service.runtime}</strong></span>
                {service.dataStores?.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Database className="w-3 h-3" />
                    {service.dataStores.join(', ')}
                  </span>
                )}
              </div>
            </div>
            {canEdit && (
              <button
                onClick={() => setShowModal(true)}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim transition"
              >
                <Plus className="w-4 h-4" /> New Release
              </button>
            )}
          </div>

          <div className="rounded-xl bg-charcoal border border-border overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="font-semibold text-bone">Releases ({releases.length})</h2>
            </div>

            {releases.length === 0 ? (
              <div className="p-10 text-center text-sm text-steel">
                No releases modeled for this service yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {releases.map((rel) => (
                  <Link
                    key={rel._id}
                    to={`/releases/${rel._id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-surface/40 transition group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono font-semibold text-bone group-hover:text-lime transition">
                          {rel.releaseKey}
                        </span>
                        <span className="text-sm text-bone/90 truncate">{rel.title}</span>
                      </div>
                      <div className="text-xs font-mono text-steel mt-1">
                        {rel.fromVersion} <span className="text-lime">→</span> {rel.toVersion} · {rel.environment} · Updated{' '}
                        {formatDateTime(rel.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <VerdictBadge verdict={rel.analysis?.verdict || rel.status} />
                      <RecoveryModeBadge mode={rel.analysis?.recoveryMode || 'UNKNOWN'} />
                      <ArrowRight className="w-4 h-4 text-steel group-hover:text-lime transition" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl bg-charcoal border border-border panel-bevel animate-panel-in overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-bone">Create Release for {service?.name}</h2>
              <button onClick={() => setShowModal(false)} className="text-steel hover:text-bone" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateRelease} className="p-5 space-y-4">
              {formError && (
                <div className="rounded border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
                  {formError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Release Key *</label>
                  <input
                    required
                    value={form.releaseKey}
                    onChange={(e) => setForm({ ...form, releaseKey: e.target.value })}
                    placeholder="REL-1050"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm font-mono text-bone focus:border-lime focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Environment</label>
                  <select
                    value={form.environment}
                    onChange={(e) => setForm({ ...form, environment: e.target.value })}
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  >
                    <option value="production">production</option>
                    <option value="staging">staging</option>
                    <option value="canary">canary</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-steel mb-1">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Orders table index & backfill"
                  className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">From Version *</label>
                  <input
                    required
                    value={form.fromVersion}
                    onChange={(e) => setForm({ ...form, fromVersion: e.target.value })}
                    placeholder="v2.7.4"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm font-mono text-bone focus:border-lime focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">To Version *</label>
                  <input
                    required
                    value={form.toVersion}
                    onChange={(e) => setForm({ ...form, toVersion: e.target.value })}
                    placeholder="v2.8.0"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm font-mono text-bone focus:border-lime focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-steel mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What state transitions does this release perform?"
                  className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-md border border-border text-sm text-steel hover:text-bone"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim disabled:opacity-60"
                >
                  {saving ? 'Creating...' : 'Create & Open Timeline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
