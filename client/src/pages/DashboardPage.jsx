import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ShieldAlert,
  FileWarning,
  AlertOctagon,
  ArrowRight,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout.jsx';
import { VerdictBadge, RecoveryModeBadge, CriticalityBadge } from '../components/Badges.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { api, getApiError } from '../api/client.js';
import { formatDateTime } from '../utils/format.js';

export function DashboardPage() {
  const { activeWorkspaceId, activeWorkspace } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/workspaces/${activeWorkspaceId}/dashboard`);
      setData(res.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = data?.metrics || {
    activeReleases: 0,
    blockedReleases: 0,
    unprovenRecoveryClaims: 0,
    releasesWithIrreversibleSteps: 0,
  };

  const filteredReleases = (data?.recentReleases || []).filter((rel) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      rel.releaseKey.toLowerCase().includes(q) ||
      rel.title.toLowerCase().includes(q) ||
      rel.serviceName.toLowerCase().includes(q)
    );
  });

  return (
    <AppLayout>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-steel mb-1">
            {activeWorkspace?.name || 'Workspace'} · Overview
          </div>
          <h1 className="font-serif text-4xl sm:text-[42px] leading-tight tracking-[-0.015em] text-bone">
            Release Safety Overview
          </h1>
          <p className="text-sm text-steel mt-1">
            Real-time deterministic readiness computed from your release step graphs and evidence.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-border bg-charcoal text-xs font-mono uppercase tracking-wider text-steel hover:text-bone hover:border-bone transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-lime text-charcoal text-xs font-mono uppercase tracking-wider font-medium hover:bg-lime-dim transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Release
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-vermilion/40 bg-vermilion/10 px-4 py-3 text-sm text-vermilion">
          {error}
        </div>
      )}

      {/* Metrics Cards — Crisp architectural KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-bone/20 bg-charcoal divide-y sm:divide-y-0 sm:divide-x divide-border mb-8 panel-bevel">
        {[
          { label: 'Active Releases', value: metrics.activeReleases, icon: Activity, cls: 'text-lime', valCls: 'text-bone' },
          { label: 'Blocked Releases', value: metrics.blockedReleases, icon: ShieldAlert, cls: 'text-vermilion', valCls: metrics.blockedReleases > 0 ? 'text-vermilion' : 'text-bone' },
          { label: 'Unproven Claims', value: metrics.unprovenRecoveryClaims, icon: FileWarning, cls: 'text-amber', valCls: metrics.unprovenRecoveryClaims > 0 ? 'text-amber' : 'text-bone' },
          {
            label: 'Irreversible Releases',
            value: metrics.releasesWithIrreversibleSteps,
            icon: AlertOctagon,
            cls: 'text-vermilion',
            valCls: metrics.releasesWithIrreversibleSteps > 0 ? 'text-vermilion' : 'text-bone',
          },
        ].map(({ label, value, icon: Icon, cls, valCls }) => (
          <div key={label} className="p-5 hover:bg-surface/40 transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-steel">{label}</span>
              <Icon className={`w-3.5 h-3.5 ${cls}`} />
            </div>
            <div className={`font-serif text-5xl leading-none tabular-nums ${valCls}`}>
              {loading && !data ? '—' : value}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Releases Table */}
      <div className="bg-charcoal border border-bone/20 panel-bevel overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-bone">Recent Releases</h2>
            <p className="text-xs text-steel mt-0.5">Select a release to inspect its rollback frontier and recovery plan.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-steel absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="release-search"
                name="releaseSearch"
                aria-label="Filter releases by key, title, or service"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter key, service..."
                className="w-44 sm:w-56 pl-8 pr-3 py-1.5 rounded-md bg-surface border border-border text-xs font-mono text-bone placeholder:text-steel/60 focus:border-lime focus:outline-none"
              />
            </div>
            <Link to="/services" className="text-xs font-mono text-lime hover:underline whitespace-nowrap">
              Services →
            </Link>
          </div>
        </div>

        {loading && !data ? (
          <div className="p-10 text-center text-sm font-mono text-steel">Loading releases...</div>
        ) : data?.recentReleases?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface/50 text-[11px] font-mono uppercase tracking-wider text-steel">
                  <th className="py-3 px-5">Release</th>
                  <th className="py-3 px-5">Service</th>
                  <th className="py-3 px-5">Transition</th>
                  <th className="py-3 px-5">Verdict</th>
                  <th className="py-3 px-5">Recovery</th>
                  <th className="py-3 px-5">Evidence</th>
                  <th className="py-3 px-5 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredReleases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-5 text-center text-sm text-steel">
                      No releases match <span className="font-mono text-bone">"{query}"</span>.{' '}
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        className="text-lime font-mono hover:underline ml-1"
                      >
                        Clear filter
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredReleases.map((rel) => (
                  <tr key={rel._id} className="hover:bg-surface/40 transition group">
                    <td className="py-3.5 px-5">
                      <Link to={`/releases/${rel._id}`} className="block">
                        <div className="font-mono font-semibold text-bone group-hover:text-lime transition flex items-center gap-1.5">
                          <span>{rel.releaseKey}</span>
                          <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition" />
                        </div>
                        <div className="text-xs text-steel truncate max-w-[260px]">{rel.title}</div>
                      </Link>
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-mono text-xs text-bone">{rel.serviceName}</div>
                      <div className="mt-1">
                        <CriticalityBadge value={rel.serviceCriticality} />
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-steel whitespace-nowrap">
                      {rel.fromVersion} <span className="text-lime">→</span> {rel.toVersion}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <VerdictBadge verdict={rel.analysis?.verdict || rel.status} />
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <RecoveryModeBadge mode={rel.analysis?.recoveryMode || 'UNKNOWN'} />
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs whitespace-nowrap">
                      <div className="w-20">
                        <span
                          className={`tabular-nums ${
                            (rel.analysis?.evidenceCoverage ?? 0) === 100
                              ? 'text-lime'
                              : (rel.analysis?.evidenceCoverage ?? 0) === 0
                                ? 'text-vermilion'
                                : 'text-amber'
                          }`}
                        >
                          {rel.analysis?.evidenceCoverage ?? 0}%
                        </span>
                        <div className="mt-1 h-1 w-full rounded-full bg-surface overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              (rel.analysis?.evidenceCoverage ?? 0) === 100
                                ? 'bg-lime'
                                : (rel.analysis?.evidenceCoverage ?? 0) === 0
                                  ? 'bg-vermilion'
                                  : 'bg-amber'
                            }`}
                            style={{ width: `${rel.analysis?.evidenceCoverage ?? 0}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-steel text-right whitespace-nowrap">
                      {formatDateTime(rel.updatedAt)}
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <p className="text-sm text-steel mb-4">No releases yet. Create a service and model your first release.</p>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-lime text-graphite text-sm font-semibold hover:bg-lime-dim transition"
            >
              <Plus className="w-4 h-4" />
              Go to Services
            </Link>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
