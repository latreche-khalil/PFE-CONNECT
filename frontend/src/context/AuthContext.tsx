import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { DemoAccount, NotificationItem, UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  demoAccounts: DemoAccount[];
  demoMode: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  login: (email: string, password: string) => Promise<UserProfile>;
  demoLogin: (email: string) => Promise<UserProfile>;
  registerStudent: (payload: Record<string, any>) => Promise<UserProfile>;
  registerProfessor: (payload: Record<string, any>) => Promise<UserProfile>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    if (!localStorage.getItem('pfe_access_token')) return;
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.items || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // ignore transient errors
    }
  }, []);

  const loadDemoAccounts = useCallback(async () => {
    try {
      const res = await api.get('/auth/demo-accounts');
      setDemoMode(Boolean(res.data.demo_mode));
      setDemoAccounts(res.data.accounts || []);
    } catch {
      setDemoMode(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await loadDemoAccounts();
      const token = localStorage.getItem('pfe_access_token');
      if (token) {
        try {
          const res = await api.get<UserProfile>('/auth/me');
          setUser(res.data);
          await refreshNotifications();
        } catch {
          localStorage.removeItem('pfe_access_token');
          setUser(null);
        }
      }
      setLoading(false);
    };
    init();
  }, [loadDemoAccounts, refreshNotifications]);

  useEffect(() => {
    if (!user) return;
    const onFocus = () => {
      void refreshNotifications();
    };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    }, 30000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [user, refreshNotifications]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('pfe_access_token', res.data.access_token);
    setNotifications([]);
    setUnreadCount(0);
    setUser(res.data.user);
    await refreshNotifications();
    return res.data.user;
  };

  const demoLogin = async (email: string): Promise<UserProfile> => {
    const res = await api.post('/auth/demo-login', { email });
    localStorage.setItem('pfe_access_token', res.data.access_token);
    setNotifications([]);
    setUnreadCount(0);
    setUser(res.data.user);
    await refreshNotifications();
    return res.data.user;
  };

  const registerStudent = async (payload: Record<string, any>): Promise<UserProfile> => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('pfe_access_token', res.data.access_token);
    setUser(res.data.user);
    await refreshNotifications();
    return res.data.user;
  };

  const registerProfessor = async (payload: Record<string, any>): Promise<UserProfile> => {
    const res = await api.post('/auth/register-professor', payload);
    localStorage.setItem('pfe_access_token', res.data.access_token);
    setUser(res.data.user);
    await refreshNotifications();
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('pfe_access_token');
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  };

  const markNotificationRead = async (id: number) => {
    await api.post(`/notifications/${id}/read`);
    await refreshNotifications();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    await refreshNotifications();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoAccounts,
        demoMode,
        notifications,
        unreadCount,
        login,
        demoLogin,
        registerStudent,
        registerProfessor,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
