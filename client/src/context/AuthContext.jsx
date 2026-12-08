import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api, { API_ORIGIN } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [socket, setSocket] = useState(null);

  const refreshUnreadCount = useCallback(async (hasToken) => {
    if (!hasToken) {
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications');
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore notification count errors on mount
    }
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('bloodconnect_token');
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setProfile(data.profile);
      await refreshUnreadCount(true);
    } catch {
      localStorage.removeItem('bloodconnect_token');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const token = localStorage.getItem('bloodconnect_token');
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const s = io(API_ORIGIN || '/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('notification:new', () => {
      setUnreadCount((c) => c + 1);
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('bloodconnect_token', data.token);
    setUser(data.user);
    setProfile(data.profile);
    await refreshUnreadCount(true);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('bloodconnect_token', data.token);
    setUser(data.user);
    setProfile(data.profile);
    await refreshUnreadCount(true);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('bloodconnect_token');
    setUser(null);
    setProfile(null);
    setUnreadCount(0);
  };

  const getDashboardPath = (role = user?.role) => {
    if (role === 'donor') return '/donor/dashboard';
    if (role === 'patient') return '/patient/dashboard';
    if (role === 'hospital') return '/hospital/dashboard';
    if (role === 'admin') return '/admin';
    return '/';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        unreadCount,
        setUnreadCount,
        socket,
        login,
        register,
        logout,
        refreshSession: loadSession,
        refreshUnreadCount: () => refreshUnreadCount(Boolean(localStorage.getItem('bloodconnect_token'))),
        getDashboardPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
