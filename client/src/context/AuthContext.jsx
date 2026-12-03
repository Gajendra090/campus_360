import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

const BLOCKED_DEMO_EMAILS = [
  'admin@sdit.ac.in',
  'hod.cse@sdit.ac.in',
  'anitha.faculty@sdit.ac.in',
  'rajesh.ece@sdit.ac.in',
  'rahul.student@sdit.ac.in',
  'accountant@sdit.ac.in',
  'placement.officer@sdit.ac.in',
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('campus360_token') || null);
  const [loading, setLoading] = useState(true);

  const setAuthenticatedUser = (userData, authToken) => {
    localStorage.setItem('campus360_token', authToken);
    localStorage.setItem('token', authToken);
    localStorage.setItem('campus360_user', JSON.stringify(userData));
    setToken(authToken);
    setUser(userData);
  };

  // Verify session with /api/auth/me on initial mount and attach global 401 interceptor
  useEffect(() => {
    const clearSession = () => {
      localStorage.removeItem('campus360_user');
      localStorage.removeItem('campus360_token');
      localStorage.removeItem('token');
      setUser(null);
      setToken(null);
    };

    const interceptorId = axios.interceptors.response.use(
      (res) => res,
      (error) => {
        const status = error.response?.status;
        const reqUrl = error.config?.url || '';
        const isPublicAuthCall =
          reqUrl.includes('/api/auth/login') ||
          reqUrl.includes('/api/auth/forgot-password') ||
          reqUrl.includes('/api/auth/reset-password') ||
          reqUrl.includes('/api/auth/setup-admin');
        if (status === 401 && !isPublicAuthCall) {
          clearSession();
        }
        return Promise.reject(error);
      }
    );

    const loadUser = async () => {
      const storedToken = localStorage.getItem('campus360_token') || localStorage.getItem('token');
      if (!storedToken) {
        clearSession();
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get('/api/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        const verifiedUser = res.data?.data;
        const isDemoUser =
          typeof verifiedUser?.email === 'string' &&
          BLOCKED_DEMO_EMAILS.includes(verifiedUser.email.toLowerCase().trim());

        if (
          !res.data?.success ||
          !verifiedUser ||
          ['accountant', 'placement_officer'].includes(verifiedUser?.role) ||
          isDemoUser
        ) {
          clearSession();
        } else {
          setAuthenticatedUser(verifiedUser, storedToken);
        }
      } catch (err) {
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          clearSession();
        } else {
          // Preserve parsed cached user only on transient offline/proxy error
          try {
            const parsedUser = JSON.parse(localStorage.getItem('campus360_user') || 'null');
            if (parsedUser && !['accountant', 'placement_officer'].includes(parsedUser.role)) {
              setUser(parsedUser);
              setToken(storedToken);
            } else {
              clearSession();
            }
          } catch {
            clearSession();
          }
        }
      } finally {
        setLoading(false);
      }
    };

    loadUser();

    return () => {
      axios.interceptors.response.eject(interceptorId);
    };
  }, []);

  // Login handler
  const login = async (email, password) => {
    try {
      const response = await axios.post('/api/auth/login', { email, password });

      if (response.data?.success && response.data?.data?.token) {
        const { token: authToken, ...userData } = response.data.data;
        setAuthenticatedUser(userData, authToken);
        return { success: true, user: userData };
      }

      return {
        success: false,
        message: response.data?.message || 'Authentication failed. Please try again.',
      };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to login. Please try again.';
      return { success: false, message };
    }
  };

  // Logout handler
  const logout = () => {
    localStorage.removeItem('campus360_token');
    localStorage.removeItem('token');
    localStorage.removeItem('campus360_user');
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, setAuthenticatedUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use AuthContext anywhere in the app
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
