/**
 * Client API Campus.
 *
 * Wrapper léger autour de `fetch` ciblant l'API Django REST Framework.
 * Gère le stockage des jetons JWT (SimpleJWT : `access` + `refresh`),
 * l'ajout automatique de l'en-tête Authorization, et un rafraîchissement
 * basique du jeton d'accès expiré (HTTP 401) via `/auth/token/refresh/`.
 *
 * Convention API (cf. README) :
 *   - base   : NEXT_PUBLIC_API_URL (ex. http://localhost:8000/api)
 *   - login  : POST /auth/token/          { username, password } -> { access, refresh }
 *   - refresh: POST /auth/token/refresh/  { refresh }            -> { access }
 */

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

const ACCESS_KEY = "lc_access_token";
const REFRESH_KEY = "lc_refresh_token";

/** Indique si on est côté navigateur (les tokens vivent dans localStorage). */
const isBrowser = () => typeof window !== "undefined";

/* ────────────────────────────── Stockage tokens ────────────────────────── */

export const tokenStore = {
  getAccess(): string | null {
    return isBrowser() ? window.localStorage.getItem(ACCESS_KEY) : null;
  },
  getRefresh(): string | null {
    return isBrowser() ? window.localStorage.getItem(REFRESH_KEY) : null;
  },
  set(access: string, refresh?: string) {
    if (!isBrowser()) return;
    window.localStorage.setItem(ACCESS_KEY, access);
    if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    if (!isBrowser()) return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
  isAuthenticated(): boolean {
    return Boolean(this.getAccess());
  },
};

/* ─────────────────────────────── Erreurs ───────────────────────────────── */

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

/* ──────────────────────────── Requête générique ────────────────────────── */

interface RequestOptions extends Omit<RequestInit, "body"> {
  /** Corps JSON (sérialisé automatiquement). */
  body?: unknown;
  /** Ne pas joindre l'en-tête Authorization (ex. login). */
  skipAuth?: boolean;
  /** Usage interne : empêche une boucle de refresh infinie. */
  _retried?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth, _retried, headers, ...rest } = options;

  const finalHeaders = new Headers(headers);
  if (body !== undefined) finalHeaders.set("Content-Type", "application/json");

  const access = tokenStore.getAccess();
  if (!skipAuth && access) {
    finalHeaders.set("Authorization", `Bearer ${access}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Rafraîchissement basique : un seul essai sur 401 si on a un refresh token.
  if (res.status === 401 && !skipAuth && !_retried && tokenStore.getRefresh()) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, { ...options, _retried: true });
    }
    tokenStore.clear();
  }

  if (!res.ok) {
    const data = await safeJson(res);
    const message =
      (data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : null) ?? `Erreur API (${res.status})`;
    throw new ApiError(res.status, message, data);
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;
  return (await safeJson(res)) as T;
}

async function safeJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Tente de rafraîchir le jeton d'accès. Retourne true en cas de succès. */
async function tryRefresh(): Promise<boolean> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { access?: string; refresh?: string };
    if (!data.access) return false;
    tokenStore.set(data.access, data.refresh);
    return true;
  } catch {
    return false;
  }
}

/* ─────────────────────────── Méthodes publiques ────────────────────────── */

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};

/* ─────────────────────────────── Auth ──────────────────────────────────── */

export interface TokenPair {
  access: string;
  refresh: string;
}

/**
 * Authentifie l'utilisateur via /auth/token/ et stocke la paire de jetons.
 */
export async function login(
  username: string,
  password: string,
): Promise<TokenPair> {
  const tokens = await api.post<TokenPair>(
    "/auth/token/",
    { username, password },
    { skipAuth: true },
  );
  tokenStore.set(tokens.access, tokens.refresh);
  return tokens;
}

/** Déconnecte l'utilisateur (purge locale des jetons). */
export function logout() {
  tokenStore.clear();
}

/**
 * Profil de l'utilisateur connecté, tel qu'exposé par `/api/auth/me/`.
 * Le rôle fait foi : il est défini côté serveur et ne peut pas être choisi
 * librement par le client.
 */
export interface CurrentUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  /** Valeur brute du rôle backend (admin, staff, teacher, student, parent, direction). */
  role: string;
  /** Libellé français du rôle (ex. « Enseignant »). */
  role_display: string;
  phone: string;
  /** Id de la fiche apprenant rattachée (null si le compte n'en a pas). */
  student_id: number | null;
  /** Id de la fiche enseignant rattachée (null si le compte n'en a pas). */
  teacher_id: number | null;
  is_active: boolean;
  is_staff: boolean;
  date_joined: string;
}

/** Récupère le profil de l'utilisateur authentifié (rôle réel, identité). */
export function fetchMe(): Promise<CurrentUser> {
  return api.get<CurrentUser>("/auth/me/");
}

/* ───────────────────────── Téléchargement binaire ──────────────────────── */

/**
 * Récupère un endpoint binaire (PDF…) avec le jeton JWT et déclenche le
 * téléchargement / l'ouverture du fichier côté navigateur. Tente un
 * rafraîchissement du jeton une fois sur 401, comme `request()`.
 */
export async function downloadFile(
  path: string,
  fallbackName = "document",
): Promise<void> {
  const fetchBlob = async (): Promise<Response> => {
    const headers = new Headers();
    const access = tokenStore.getAccess();
    if (access) headers.set("Authorization", `Bearer ${access}`);
    return fetch(`${API_URL}${path}`, { headers });
  };

  let res = await fetchBlob();
  if (res.status === 401 && tokenStore.getRefresh()) {
    if (await tryRefresh()) {
      res = await fetchBlob();
    } else {
      tokenStore.clear();
    }
  }
  if (!res.ok) {
    throw new ApiError(res.status, `Téléchargement impossible (${res.status})`);
  }

  // Nom de fichier suggéré par le serveur, sinon repli.
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const filename = match?.[1] ?? fallbackName;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
