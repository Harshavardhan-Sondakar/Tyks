import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { User, UserRole } from "@/types";
import { getApiUrl } from "@/lib/query-client";

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isLoading: boolean;
  isAuthenticated: boolean;
  accessToken: string | null;
  login: (user: any, token: string) => Promise<void>;
  loginLegacy: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (email: string, password: string, name: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

const AUTH_STORAGE_KEY = "@ticketflow:auth";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const role: UserRole = user?.role || "USER";

  useEffect(() => {
    loadStoredAuth();
  }, []);

  async function loadStoredAuth() {
    try {
      const storedData = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (storedData) {
        const { token, user: storedUser } = JSON.parse(storedData);
        if (token) {
          const verifiedUser = await verifyToken(token);
          if (verifiedUser) {
            setUser(verifiedUser);
            setAccessToken(token);
          } else {
            await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }
      }
    } catch (error) {
      console.error("Failed to load auth:", error);
    } finally {
      setIsLoading(false);
    }
  }

  async function verifyToken(token: string): Promise<User | null> {
    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) return null;
      const data = await response.json();
      return transformUser(data.user);
    } catch {
      return null;
    }
  }

  function transformUser(dbUser: any): User {
    return {
      id: dbUser.id,
      name: dbUser.name || "",
      email: dbUser.email,
      phone: dbUser.phone || "",
      role: (dbUser.role as UserRole) || "USER",
      avatarUrl: dbUser.avatar_url || dbUser.avatarUrl,
      createdAt: dbUser.created_at || dbUser.createdAt,
    };
  }

  async function login(userData: any, token: string): Promise<void> {
    const transformedUser = transformUser(userData);
    setUser(transformedUser);
    setAccessToken(token);

    await AsyncStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: token,
        user: transformedUser,
      })
    );
  }

  async function loginLegacy(email: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, error: data.error || "Login failed" };
      }

      await login(data.user, data.session.access_token);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || "Login failed" };
    }
  }

  async function register(email: string, password: string, name: string): Promise<{ success: boolean; error?: string }> {
    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, error: data.error || "Registration failed" };
      }

      const loginResult = await loginLegacy(email, password);
      return loginResult;
    } catch (error: any) {
      return { success: false, error: error.message || "Registration failed" };
    }
  }

  async function logout() {
    setUser(null);
    setAccessToken(null);
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
  }

  function updateUser(updates: Partial<User>) {
    if (user) {
      setUser({ ...user, ...updates });
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoading,
        isAuthenticated: !!user,
        accessToken,
        login,
        loginLegacy,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
