import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Boxes, Settings, LogOut, Menu, X } from 'lucide-react';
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
      <header className="no-print md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-charcoal/95 backdrop-blur border-b border-border">
        <Link to="/dashboard">
          <BrandLogo size="sm" />
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="p-2 rounded border border-border text-bone hover:bg-surface"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`no-print ${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'
        } md:flex md:sticky md:top-0 md:h-screen w-64 shrink-0 flex-col bg-charcoal border-r border-border`}
      >
        <div className="px-5 py-5 border-b border-border flex items-center justify-between">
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
          <label htmlFor="ws-select" className="block text-[10px] font-mono uppercase tracking-widest text-steel mb-1.5">
            Workspace
          </label>
          {workspaces.length > 1 ? (
            <select
              id="ws-select"
              value={activeWorkspace?.id || ''}
              onChange={(e) => selectWorkspace(e.target.value)}
              className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-sm text-bone focus:border-lime"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="px-2.5 py-1.5 rounded bg-surface border border-border text-sm text-bone font-medium truncate">
              {activeWorkspace?.name || 'No Workspace'}
            </div>
          )}
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-steel">
            <span>Role: {activeWorkspace?.role || '—'}</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition ${
                  isActive
                    ? 'bg-lime/10 text-lime border border-lime/25'
                    : 'text-steel hover:text-bone hover:bg-surface border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium text-bone truncate">{user?.name}</div>
              <div className="text-xs text-steel font-mono truncate">{user?.email}</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded border border-border text-steel hover:text-vermilion hover:border-vermilion/40 transition"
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
