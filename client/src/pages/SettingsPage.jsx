import React from 'react';
import { AppLayout } from '../components/AppLayout.jsx';
import { useAuth } from '../hooks/useAuth.jsx';

export function SettingsPage() {
  const { user, activeWorkspace, workspaces } = useAuth();

  return (
    <AppLayout>
      <div className="mb-8">
        <div className="font-mono text-xs uppercase tracking-widest text-lime mb-1">Account</div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-steel mt-1">Workspace metadata, role, and account details.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl bg-charcoal border border-border card-bevel p-6 space-y-4">
          <h2 className="font-semibold text-bone">Profile</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-steel">Name</span>
              <span className="font-medium text-bone">{user?.name}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-steel">Email</span>
              <span className="font-mono text-xs text-bone">{user?.email}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-steel">User ID</span>
              <span className="font-mono text-xs text-steel">{user?.id}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-charcoal border border-border card-bevel p-6 space-y-4">
          <h2 className="font-semibold text-bone">Active Workspace</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-steel">Name</span>
              <span className="font-medium text-bone">{activeWorkspace?.name || '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-steel">Slug</span>
              <span className="font-mono text-xs text-bone">{activeWorkspace?.slug || '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-steel">Your Role</span>
              <span className="font-mono text-xs text-lime">{activeWorkspace?.role || '—'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-steel">Total Workspaces</span>
              <span className="font-mono text-xs text-bone">{workspaces.length}</span>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
