"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

/**
 * Garde de routes du portail.
 *
 * Garde côté client : si aucune session valide n'est présente une fois la
 * réhydratation terminée (`ready`), on redirige vers /login. On attend aussi
 * que le profil réel (`role`, chargé depuis `/auth/me/`) soit disponible avant
 * d'afficher le portail : cela garantit aux écrans enfants un rôle non nul et
 * évite tout flash de contenu protégé.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, ready, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !isAuthenticated) {
      router.replace("/login");
    }
  }, [ready, isAuthenticated, router]);

  if (!ready || !isAuthenticated || !role) {
    return (
      <div
        className="flex min-h-screen items-center justify-center text-sm text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        Chargement du portail…
      </div>
    );
  }

  return <>{children}</>;
}
