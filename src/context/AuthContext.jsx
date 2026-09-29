// NOTE: localStorage is used for token storage for hackathon MVP simplicity. For production, httpOnly cookies with SameSite=Strict would be the secure choice.
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('bharatinvest_token'));
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    async function restoreSession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await axiosClient.get('/auth/me');
        setUser(res.user);
      } catch (err) {
        // Token invalid/expired — clear it
        localStorage.removeItem('bharatinvest_token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    restoreSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    localStorage.setItem('bharatinvest_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const signup = useCallback(async (name, email, password, confirmPassword) => {
    const res = await axiosClient.post('/auth/signup', { name, email, password, confirmPassword });
    localStorage.setItem('bharatinvest_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('bharatinvest_token');
    setToken(null);
    setUser(null);
    // Fire-and-forget server logout
    axiosClient.post('/auth/logout').catch(() => {});
  }, []);

  const updateProfile = useCallback(async (data) => {
    const res = await axiosClient.put('/auth/profile', data);
    setUser(res.user);
    return res;
  }, []);

  const updatePassword = useCallback(async (data) => {
    const res = await axiosClient.put('/auth/password', data);
    return res;
  }, []);

  const value = { user, token, loading, login, signup, logout, updateProfile, updatePassword };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export default AuthContext;
