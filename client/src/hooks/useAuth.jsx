import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(
    () => localStorage.getItem('cruxledger_workspace') || ''
  );
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const token = localStorage.getItem('cruxledger_token');
    if (!token) {
      setUser(null);
      setWorkspaces([]);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setWorkspaces(data.workspaces || []);
      if (data.workspaces?.length) {
        setActiveWorkspaceId((prev) => {
          const valid = data.workspaces.find((w) => w.id === prev);
          const next = valid ? valid.id : data.workspaces[0].id;
          localStorage.setItem('cruxledger_workspace', next);
          return next;
        });
      }
    } catch {
      setUser(null);
      setWorkspaces([]);
      localStorage.removeItem('cruxledger_token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (data.token) localStorage.setItem('cruxledger_token', data.token);
    setUser(data.user);
    setWorkspaces(data.workspaces || []);
    const firstWs = data.workspaces?.[0]?.id || '';
    if (firstWs) {
      setActiveWorkspaceId(firstWs);
      localStorage.setItem('cruxledger_workspace', firstWs);
    }
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data.token) localStorage.setItem('cruxledger_token', data.token);
    setUser(data.user);
    setWorkspaces(data.workspaces || []);
    const firstWs = data.workspaces?.[0]?.id || '';
    if (firstWs) {
      setActiveWorkspaceId(firstWs);
      localStorage.setItem('cruxledger_workspace', firstWs);
    }
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('cruxledger_token');
    localStorage.removeItem('cruxledger_workspace');
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceId('');
  };

  const selectWorkspace = (id) => {
    setActiveWorkspaceId(id);
    localStorage.setItem('cruxledger_workspace', id);
  };

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        activeWorkspaceId: activeWorkspace?.id || '',
        selectWorkspace,
        loading,
        login,
        register,
        logout,
        refreshAuth: hydrate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
