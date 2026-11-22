import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, onUnauthorized, tokenStore } from "@/lib/api";
import type { AuthResponse, User } from "@/types/music";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (username: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  setUser: (user: User) => void;
  applySession: (session: AuthResponse) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const ME_QUERY_KEY = ["auth", "me"] as const;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => tokenStore.get());

  const meQuery = useQuery({
    queryKey: [...ME_QUERY_KEY, token],
    queryFn: api.auth.me,
    enabled: Boolean(token),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const clearSession = useCallback(() => {
    tokenStore.set(null);
    setToken(null);
    // Drop every cached personal query (likes, stats, my playlists...).
    queryClient.removeQueries({ queryKey: ["me"] });
    queryClient.removeQueries({ queryKey: ME_QUERY_KEY });
    queryClient.invalidateQueries();
  }, [queryClient]);

  useEffect(() => onUnauthorized(clearSession), [clearSession]);

  const applySession = useCallback(
    (session: AuthResponse) => {
      tokenStore.set(session.token);
      queryClient.setQueryData([...ME_QUERY_KEY, session.token], session.user);
      setToken(session.token);
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    },
    [queryClient],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await api.auth.login({ email, password });
      applySession(session);
      return session.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const session = await api.auth.register({ username, email, password });
      applySession(session);
      return session.user;
    },
    [applySession],
  );

  const setUser = useCallback((user: User) => queryClient.setQueryData([...ME_QUERY_KEY, token], user), [queryClient, token]);

  const user = token ? (meQuery.data ?? null) : null;
  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isLoading: Boolean(token) && meQuery.isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout: clearSession,
      setUser,
      applySession,
    }),
    [user, token, meQuery.isLoading, login, register, clearSession, setUser, applySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
