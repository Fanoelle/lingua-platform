"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { ProfileBadge } from "@/components/layout/role-switcher";
import { useAuth } from "@/hooks/use-auth";
import { attendanceAlertsApi } from "@/lib/resources";

/**
 * Barre supérieure du portail (sticky, effet verre dépoli) :
 * recherche réelle (redirige vers la liste des apprenants), notifications
 * réelles (alertes d'assiduité), badge de profil (identité + rôle réels),
 * bascule de thème, et déconnexion.
 */
export function Topbar() {
  const router = useRouter();
  const { signOut } = useAuth();

  const [query, setQuery] = useState("");
  // Compteur réel d'alertes d'assiduité (0 = pas de pastille).
  const [alertCount, setAlertCount] = useState(0);

  // Récupère le nombre d'alertes au montage. On ignore silencieusement les
  // erreurs (ex. 403 si le rôle n'a pas accès) : la cloche reste neutre.
  useEffect(() => {
    let active = true;
    attendanceAlertsApi
      .list()
      .then((res) => {
        if (active) setAlertCount(res.alerts.length);
      })
      .catch(() => {
        /* accès refusé ou erreur réseau : on n'affiche aucune pastille. */
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/students?search=${encodeURIComponent(q)}`);
  };

  const handleSignOut = () => {
    signOut();
    router.replace("/login");
  };

  const hasAlerts = alertCount > 0;

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      {/* Recherche réelle */}
      <form
        onSubmit={handleSearch}
        role="search"
        className="relative w-full max-w-md"
      >
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          name="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un apprenant…"
          aria-label="Rechercher un apprenant"
          className="rounded-full bg-muted/60 pl-9 transition-colors focus-visible:bg-background"
        />
      </form>

      <div className="ml-auto flex items-center gap-2">
        {/* Notifications (compteur réel d'alertes d'assiduité) */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard")}
          aria-label={
            hasAlerts
              ? `Alertes d'assiduité (${alertCount} active${alertCount > 1 ? "s" : ""})`
              : "Alertes d'assiduité"
          }
          className="relative rounded-full"
        >
          <Bell aria-hidden="true" />
          {hasAlerts && (
            <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-danger-foreground tabular-nums ring-2 ring-background">
              {alertCount > 9 ? "9+" : alertCount}
            </span>
          )}
        </Button>

        <ProfileBadge />
        <ThemeToggle />

        <Button
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          aria-label="Se déconnecter"
          className="rounded-full"
        >
          <LogOut aria-hidden="true" />
          <span className="hidden sm:inline">Déconnexion</span>
        </Button>
      </div>
    </header>
  );
}
