"use client";

import { UserCog } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { ROLES, ROLE_LABELS, isRole } from "@/lib/roles";

/**
 * Sélecteur de profil/rôle (top-bar).
 *
 * Phase 1 : permet de prévisualiser le portail selon chaque rôle (la nav est
 * filtrée en conséquence). En vague 2, le rôle réel proviendra du backend.
 * Implémenté avec un <select> natif pour une accessibilité clavier garantie.
 */
export function RoleSwitcher() {
  const { role, setRole } = useAuth();

  return (
    <label className="flex h-9 items-center gap-2 rounded-full border border-border bg-background px-3 text-sm transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background">
      <UserCog
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="sr-only">Profil actif</span>
      <select
        value={role}
        onChange={(e) => {
          if (isRole(e.target.value)) setRole(e.target.value);
        }}
        aria-label="Changer de profil"
        className="cursor-pointer appearance-none bg-transparent pr-1 font-medium focus-visible:outline-none"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
    </label>
  );
}
