"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

/**
 * Garde de routes du portail.
 *
 * Garde simple côté client : si aucun jeton n'est présent une fois la session
 * réhydratée, on redirige vers /login. Tant que la lecture du localStorage
 * n'est pas terminée (`ready`), on affiche un état de chargement pour éviter
 * tout flash de contenu protégé.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !isAuthenticated) {
      router.replace("/login");
    }
  }, [ready, isAuthenticated, router]);

  if (!ready || !isAuthenticated) {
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
