import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { AuthUser, LoginInput, RegisterInput } from '@/types/auth';
import { login as apiLogin, register as apiRegister, getMe as apiGetMe } from '@/api/auth.api';
import {
  getStoredToken,
  setStoredToken,
  removeStoredToken,
  AUTH_EXPIRED_EVENT,
} from '@/api/client';

export interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Restore session on application startup
  useEffect(() => {
    let isMounted = true; 

    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const data = await apiGetMe();
        if (isMounted) {
          setUser(data.user);
        }
      } catch {
        // Token was invalid or expired
        removeStoredToken();
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Listen for session expiration events dispatched by apiClient
  useEffect(() => {
    const handleAuthExpired = () => {
      setUser(null);
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const data = await apiLogin(input);
      setStoredToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const data = await apiRegister(input);
      setStoredToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback((): void => {
    removeStoredToken();
    setUser(null);
  }, []);

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
