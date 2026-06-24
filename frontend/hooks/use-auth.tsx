"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  tokenStore,
  type CurrentUser,
} from "@/lib/api";
import { isRole, type Role } from "@/lib/roles";

/**
 * Contexte d'authentification / session côté client.
 *
 * Le rôle n'est PLUS choisi librement : il est dérivé du backend via
 * `/api/auth/me/` après la connexion JWT. L'identité réelle (nom, e-mail,
 * rôle) est exposée à toute l'application, ce qui permet le cloisonnement des
 * vues par utilisateur (un enseignant ne voit que ses séances, etc.).
 *
 * Tant que `/me` n'a pas répondu, `role` vaut `null`. Le portail est gardé par
 * `<AuthGuard>`, qui attend `ready` ET un rôle résolu : les écrans enfants
 * peuvent donc considérer `role` comme non nul.
 */

interface AuthContextValue {
  /** Une session valide est-elle active (jeton + profil chargé) ? */
  isAuthenticated: boolean;
  /** Profil chargé depuis `/auth/me/` (null tant que non chargé). */
  user: CurrentUser | null;
  /** Rôle réel dérivé du backend (null tant que `/me` n'a pas répondu). */
  role: Role | null;
  /** Réhydratation initiale (jeton + profil) terminée ? */
  ready: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Recharge le profil depuis le backend (après mise à jour du compte). */
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Convertit le rôle brut du backend en `Role` typé (ou null si inconnu). */
function toRole(raw: string | undefined): Role | null {
  return isRole(raw) ? raw : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [ready, setReady] = useState(false);

  /** Charge le profil réel ; purge la session si le jeton est invalide. */
  const loadProfile = useCallback(async () => {
    try {
      const me = await fetchMe();
      setUser(me);
      setIsAuthenticated(true);
    } catch {
      // Jeton absent/expiré ou /me en échec : session considérée fermée.
      apiLogout();
      setUser(null);
      setIsAuthenticated(false);
    }
  }, []);

  // Réhydratation au montage : si un jeton existe, on récupère le profil réel.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (tokenStore.isAuthenticated()) {
        await loadProfile();
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadProfile]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      await apiLogin(username, password);
      await loadProfile();
    },
    [loadProfile],
  );

  const signOut = useCallback(() => {
    apiLogout();
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const role = useMemo(() => toRole(user?.role), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      user,
      role,
      ready,
      signIn,
      signOut,
      refresh: loadProfile,
    }),
    [isAuthenticated, user, role, ready, signIn, signOut, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>.");
  return ctx;
}
