import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../components/Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { getApiError } from '../api/client.js';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        workspaceName: workspaceName.trim() || undefined,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Could not create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-graphite bg-grid-subtle bg-hero-glow flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-panel-in">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex justify-center hover:opacity-90 transition">
            <BrandLogo size="lg" />
          </Link>
          <p className="text-sm text-steel mt-3">Create a workspace to model your releases.</p>
        </div>

        <div className="bg-charcoal border border-bone/25 p-7 panel-bevel">
          <h1 className="font-serif text-3xl text-bone mb-1">Create account</h1>
          <p className="text-xs text-steel mb-6">Your first workspace is created automatically.</p>

          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-vermilion/40 bg-vermilion/10 px-3 py-2.5 text-xs text-vermilion">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="name" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Full name
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm text-bone placeholder:text-steel/50 focus:border-lime focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="workspaceName" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Workspace name <span className="text-steel/60">(optional)</span>
              </label>
              <input
                id="workspaceName"
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="Northstar Commerce"
                className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm text-bone placeholder:text-steel/50 focus:border-lime focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Work email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm text-bone placeholder:text-steel/50 focus:border-lime focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Password <span className="text-steel/60">(min 8 chars)</span>
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm text-bone placeholder:text-steel/50 focus:border-lime focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-lime px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] font-medium text-charcoal hover:bg-lime-dim disabled:opacity-60 transition"
            >
              {submitting ? 'Creating workspace...' : 'Create workspace'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-steel mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-lime hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
