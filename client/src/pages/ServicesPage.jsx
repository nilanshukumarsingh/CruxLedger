import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Boxes, ArrowRight, X, Database, Search } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.jsx';
import { CriticalityBadge } from '../components/Badges.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { api, getApiError } from '../api/client.js';

export function ServicesPage() {
  const { activeWorkspaceId, activeWorkspace } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [query, setQuery] = useState('');

  const [form, setForm] = useState({
    name: '',
    owner: '',
    criticality: 'HIGH',
    currentVersion: 'v1.0.0',
    runtime: 'Node.js 20',
    dataStores: 'MongoDB',
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/workspaces/${activeWorkspaceId}/services`);
      setServices(data.services || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load services.'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        dataStores: form.dataStores
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await api.post(`/workspaces/${activeWorkspaceId}/services`, payload);
      setShowModal(false);
      setForm({
        name: '',
        owner: '',
        criticality: 'HIGH',
        currentVersion: 'v1.0.0',
        runtime: 'Node.js 20',
        dataStores: 'MongoDB',
        description: '',
      });
      await load();
    } catch (err) {
      setFormError(getApiError(err, 'Failed to create service.'));
    } finally {
      setSaving(false);
    }
  };

  const canEdit = activeWorkspace?.role === 'OWNER' || activeWorkspace?.role === 'EDITOR';
  const filteredServices = services.filter((svc) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      svc.name.toLowerCase().includes(q) ||
      (svc.owner || '').toLowerCase().includes(q) ||
      (svc.runtime || '').toLowerCase().includes(q)
    );
  });

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel mb-1">Catalog</div>
          <h1 className="font-serif text-4xl sm:text-[42px] leading-tight text-bone">Services</h1>
          <p className="text-sm text-steel mt-1">
            Register production services to track releases, versions, and state-transition graphs.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {services.length > 0 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-steel absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="service-search"
                name="serviceSearch"
                aria-label="Filter services"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter services..."
                className="w-44 sm:w-52 pl-8 pr-3 py-2 rounded-md bg-charcoal border border-border text-xs font-mono text-bone placeholder:text-steel/60 focus:border-lime focus:outline-none"
              />
            </div>
          )}
          {canEdit && (
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Service
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-sm text-vermilion">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl bg-charcoal border border-border p-12 text-center font-mono text-sm text-steel">
          Loading services...
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-xl bg-charcoal border border-border p-12 text-center">
          <Boxes className="w-8 h-8 text-steel mx-auto mb-3" />
          <p className="text-sm text-steel mb-4">No services registered in this workspace yet.</p>
          {canEdit && (
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim transition"
            >
              <Plus className="w-4 h-4" />
              Create your first service
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3 rounded-xl bg-charcoal border border-border p-10 text-center text-sm text-steel">
              No services match <span className="font-mono text-bone">"{query}"</span>.{' '}
              <button type="button" onClick={() => setQuery('')} className="text-lime font-mono hover:underline ml-1">
                Clear filter
              </button>
            </div>
          ) : (
            filteredServices.map((svc) => (
            <Link
              key={svc._id}
              to={`/services/${svc._id}`}
              className="group bg-charcoal border border-bone/20 card-bevel p-5 hover:border-lime transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="font-mono font-semibold text-base text-bone group-hover:text-lime transition flex items-center gap-1.5">
                    <span>{svc.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition" />
                  </div>
                  <CriticalityBadge value={svc.criticality} />
                </div>
                <p className="text-xs text-steel leading-relaxed mb-4 min-h-[32px]">
                  {svc.description || 'No service description provided.'}
                </p>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-border text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-steel">Current version</span>
                  <span className="text-bone">{svc.currentVersion}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-steel">Owner</span>
                  <span className="text-bone/90 truncate max-w-[160px]">{svc.owner}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-steel">Releases</span>
                  <span className="text-bone">
                    {svc.activeReleases} active
                    {svc.blockedReleases > 0 && (
                      <span className="text-vermilion ml-1.5">({svc.blockedReleases} blocked)</span>
                    )}
                  </span>
                </div>
                {svc.dataStores?.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <Database className="w-3 h-3 text-steel" />
                    {svc.dataStores.map((ds) => (
                      <span key={ds} className="px-1.5 py-0.5 rounded bg-surface border border-border text-[10px] text-steel">
                        {ds}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Link>
          )))}
        </div>
      )}

      {/* Create Service Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl bg-charcoal border border-border panel-bevel animate-panel-in overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="font-semibold text-bone">Create Service</h2>
              <button onClick={() => setShowModal(false)} className="text-steel hover:text-bone" aria-label="Close modal">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {formError && (
                <div className="rounded border border-vermilion/40 bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
                  {formError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="billing-service"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Current version *</label>
                  <input
                    required
                    value={form.currentVersion}
                    onChange={(e) => setForm({ ...form, currentVersion: e.target.value })}
                    placeholder="v2.1.0"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm font-mono text-bone focus:border-lime focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Owner</label>
                  <input
                    value={form.owner}
                    onChange={(e) => setForm({ ...form, owner: e.target.value })}
                    placeholder="Payments Platform"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Criticality</label>
                  <select
                    value={form.criticality}
                    onChange={(e) => setForm({ ...form, criticality: e.target.value })}
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Runtime</label>
                  <input
                    value={form.runtime}
                    onChange={(e) => setForm({ ...form, runtime: e.target.value })}
                    placeholder="Node.js 20"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-steel mb-1">Data stores (comma-sep)</label>
                  <input
                    value={form.dataStores}
                    onChange={(e) => setForm({ ...form, dataStores: e.target.value })}
                    placeholder="MongoDB, Redis"
                    className="w-full rounded bg-surface border border-border px-3 py-2 text-sm text-bone focus:border-lime focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-steel mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short operational summary..."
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
                  {saving ? 'Creating...' : 'Create Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
