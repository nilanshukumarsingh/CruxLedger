import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Boxes, Settings, LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { BrandLogo } from './Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';

export function AppLayout({ children }) {
  const { user, activeWorkspace, workspaces, selectWorkspace, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/services', label: 'Services', icon: Boxes },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-graphite text-bone flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="no-print md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-charcoal/90 backdrop-blur-md border-b border-border">
        <Link to="/dashboard">
          <BrandLogo size="sm" />
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="p-2 rounded-md border border-border bg-surface text-bone hover:border-lime/40 transition"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* Mobile scrim */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print ${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex shadow-2xl' : 'hidden'
        } md:flex md:sticky md:top-0 md:h-screen w-64 shrink-0 flex-col bg-charcoal/95 border-r border-border`}
      >
        <div className="px-5 h-16 border-b border-border flex items-center justify-between">
          <Link to="/" className="hover:opacity-90 transition">
            <BrandLogo />
          </Link>
          <button
            className="md:hidden p-1 text-steel hover:text-bone"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="px-4 py-4 border-b border-border">
          {workspaces.length > 1 ? (
            <>
              <label htmlFor="ws-select" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-steel mb-1.5">
                Workspace
              </label>
              <select
                id="ws-select"
                name="workspace"
                value={activeWorkspace?.id || ''}
                onChange={(e) => selectWorkspace(e.target.value)}
                className="w-full bg-surface border border-border rounded-md px-2.5 py-2 text-sm text-bone focus:border-lime focus:outline-none"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <div className="block text-[10px] font-mono uppercase tracking-[0.18em] text-steel mb-1.5">
                Workspace
              </div>
              <div className="px-2.5 py-2 rounded-md bg-surface border border-border card-bevel flex items-center justify-between gap-2">
                <span className="text-sm text-bone font-medium truncate">
                  {activeWorkspace?.name || 'No Workspace'}
                </span>
                <span className="w-2 h-2 rounded-full bg-lime shrink-0" title="Active workspace" />
              </div>
            </>
          )}
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-steel">
            <span>Role</span>
            <span className="text-lime/90">{activeWorkspace?.role || '—'}</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition ${
                  isActive
                    ? 'bg-lime/10 text-lime border border-lime/20'
                    : 'text-steel hover:text-bone hover:bg-surface/80 border border-transparent'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-lime" aria-hidden="true" />
                  )}
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <div className="pt-4 mt-4 border-t border-border/70">
            <a
              href="https://github.com/nilanshukumarsingh/CruxLedger"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between px-3 py-2 rounded-md text-xs font-mono text-steel hover:text-bone hover:bg-surface/60 transition"
            >
              <span>GitHub Repository</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
            </a>
          </div>
        </nav>

        <div className="p-4 border-t border-border bg-graphite/40">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-lime/10 border border-lime/30 flex items-center justify-center font-mono text-xs font-bold text-lime shrink-0">
                {(user?.name || 'U').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-bone truncate">{user?.name}</div>
                <div className="text-[11px] text-steel font-mono truncate">{user?.email}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-md border border-border text-steel hover:text-vermilion hover:border-vermilion/40 hover:bg-vermilion/5 transition shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0 overflow-x-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
