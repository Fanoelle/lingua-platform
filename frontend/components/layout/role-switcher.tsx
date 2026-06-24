"use client";

import { UserRound } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_LABELS, type Role } from "@/lib/roles";

/**
 * Badge de profil (top-bar) — LECTURE SEULE.
 *
 * Affiche l'identité et le rôle RÉELS de l'utilisateur connecté, dérivés de
 * `/api/auth/me/`. Le rôle ne peut plus être choisi librement côté client :
 * le précédent sélecteur de profil était une façade de sécurité (il modifiait
 * la navigation sans rien changer aux droits réels). Les autorisations sont
 * désormais appliquées côté serveur (RBAC + cloisonnement par utilisateur).
 */
export function ProfileBadge() {
  const { user, role } = useAuth();
  if (!user || !role) return null;

  const fullName =
    `${user.first_name} ${user.last_name}`.trim() || user.username;
  const initials = initialsOf(user.first_name, user.last_name, user.username);

  return (
    <div
      className="flex h-9 items-center gap-2 rounded-full border border-border bg-background px-2 pr-3 text-sm shadow-sm"
      title={`${fullName} — ${roleLabel(role)}`}
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold uppercase text-primary ring-1 ring-primary/10">
        {initials || <UserRound className="size-3.5" aria-hidden="true" />}
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="max-w-[10rem] truncate font-medium text-foreground">
          {fullName}
        </span>
        <span className="mt-0.5 max-w-[10rem] truncate text-[11px] text-muted-foreground">
          {roleLabel(role)}
        </span>
      </span>
    </div>
  );
}

/** Compatibilité : ancien nom du composant. */
export const RoleSwitcher = ProfileBadge;

function roleLabel(role: Role): string {
  return ROLE_LABELS[role] ?? role;
}

function initialsOf(first: string, last: string, username: string): string {
  const a = first.trim().charAt(0);
  const b = last.trim().charAt(0);
  const combined = `${a}${b}`.trim();
  return (combined || username.charAt(0)).toUpperCase();
}
