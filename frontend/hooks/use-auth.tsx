"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { login as apiLogin, logout as apiLogout, tokenStore } from "@/lib/api";
import { isRole, type Role } from "@/lib/roles";

/**
 * Contexte d'authentification / session côté client.
 *
 * Phase 1 : l'état d'auth repose sur la présence d'un jeton JWT en localStorage.
 * Le rôle courant est conservé localement (sélecteur de profil de la top-bar)
 * en attendant que le backend expose le rôle réel de l'utilisateur (ex. via un
 * endpoint /auth/me/ que la vague 2 pourra brancher ici).
 */

const ROLE_KEY = "lc_role";

interface AuthContextValue {
  /** L'utilisateur possède-t-il un jeton valide en local ? */
  isAuthenticated: boolean;
  /** Chargement initial (lecture localStorage) terminé ? */
  ready: boolean;
  /** Rôle actif utilisé pour filtrer la navigation. */
  role: Role;
  setRole: (role: Role) => void;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);
  const [role, setRoleState] = useState<Role>("direction");

  // Réhydratation au montage (les tokens vivent dans localStorage).
  useEffect(() => {
    setIsAuthenticated(tokenStore.isAuthenticated());
    const stored = window.localStorage.getItem(ROLE_KEY);
    if (isRole(stored)) setRoleState(stored);
    setReady(true);
  }, []);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    window.localStorage.setItem(ROLE_KEY, next);
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    await apiLogin(username, password);
    setIsAuthenticated(true);
  }, []);

  const signOut = useCallback(() => {
    apiLogout();
    setIsAuthenticated(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ isAuthenticated, ready, role, setRole, signIn, signOut }),
    [isAuthenticated, ready, role, setRole, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>.");
  return ctx;
}
