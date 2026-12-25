import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, AlertCircle, Terminal } from 'lucide-react';
import { BrandLogo } from '../components/Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { getApiError } from '../api/client.js';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail('demo@cruxledger.dev');
    setPassword('CruxLedgerDemo2026!');
    setError('');
  };

  return (
    <div className="min-h-screen bg-graphite bg-grid-subtle bg-hero-glow flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-panel-in">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex justify-center hover:opacity-90 transition">
            <BrandLogo size="lg" />
          </Link>
          <p className="text-sm text-steel mt-3">
            Every release changes state. Know which changes you can undo.
          </p>
        </div>

        <div className="bg-charcoal border border-bone/25 p-7 panel-bevel">
          <h1 className="font-serif text-3xl text-bone mb-1">Sign in</h1>
          <p className="text-xs text-steel mb-6">Access your workspace and release reversibility graphs.</p>

          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-vermilion/40 bg-vermilion/10 px-3 py-2.5 text-xs text-vermilion">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-md bg-surface border border-border px-3 py-2.5 text-sm text-bone placeholder:text-steel/50 focus:border-lime focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-mono uppercase tracking-wider text-steel mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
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
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Local dev demo helper */}
          <div className="mt-5 pt-5 border-t border-border">
            <button
              type="button"
              onClick={fillDemo}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-surface border border-border px-3 py-2.5 text-xs font-mono text-bone/90 whitespace-nowrap hover:border-lime/40 hover:text-lime transition"
            >
              <Terminal className="w-3.5 h-3.5 text-lime shrink-0" />
              <span>Use demo · demo@cruxledger.dev</span>
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-steel mt-6">
          New to CruxLedger?{' '}
          <Link to="/register" className="text-lime hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
