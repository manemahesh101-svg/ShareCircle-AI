import { useEffect, useState } from 'react';
import api from '../api/axios';
import { AuthContext } from './useAuth';

function extractApiError(error, fallbackMessage) {
  return error?.response?.data?.message || error?.message || fallbackMessage;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    api
      .get('/auth/me')
      .then((res) => {
        if (active) {
          setUser(res.data?.user || null);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setInitializing(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async ({ email, password }) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      setUser(res.data?.user || null);
      return { success: true, user: res.data?.user };
    } catch (error) {
      return {
        success: false,
        message: extractApiError(error, 'Failed to sign in. Please check your credentials.'),
      };
    } finally {
      setLoading(false);
    }
  };

  const register = async ({ name, email, password, confirmPassword, phone, city, area }) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name,
        email,
        password,
        confirmPassword,
        phone,
        city,
        area,
      });
      setUser(res.data?.user || null);
      return { success: true, user: res.data?.user };
    } catch (error) {
      return {
        success: false,
        message: extractApiError(error, 'Registration failed. Please verify your details.'),
      };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local auth state even if network request fails
    } finally {
      setUser(null);
      setLoading(false);
    }
  };

  const updateProfile = async (updates) => {
    setLoading(true);
    try {
      const res = await api.put('/users/profile', updates);
      setUser(res.data?.user || null);
      return { success: true, user: res.data?.user };
    } catch (error) {
      return {
        success: false,
        message: extractApiError(error, 'Failed to update profile.'),
      };
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        initializing,
        loading,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
