"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { getNavForRole } from "@/lib/nav";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_LABELS } from "@/lib/roles";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

/**
 * Barre latérale verticale repliable, sur surface sombre dédiée.
 * La navigation est filtrée par rôle via `getNavForRole` (source : lib/nav.ts).
 */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { role } = useAuth();
  // Rendu sous <AuthGuard> : le rôle réel est toujours résolu ici.
  if (!role) return null;
  const sections = getNavForRole(role);

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-[hsl(var(--sidebar))] text-[hsl(var(--sidebar-foreground))] transition-[width] duration-200",
        collapsed ? "w-[4.5rem]" : "w-64",
      )}
      aria-label="Navigation principale"
    >
      {/* En-tête / logo */}
      <div
        className={cn(
          "flex h-16 items-center gap-3 px-4",
          collapsed && "justify-center px-0",
        )}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-gradient shadow-lg shadow-primary/20">
          <GraduationCap className="size-5 text-white" aria-hidden="true" />
        </span>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-lg font-bold tracking-tight">
              Campus
            </span>
            <span className="block truncate text-[11px] font-medium text-[hsl(var(--sidebar-muted))]">
              Gestion de l&apos;institut
            </span>
          </div>
        )}
      </div>

      <div className="mx-4 h-px bg-white/10" aria-hidden="true" />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {sections.map((section, i) => (
          <div key={section.title ?? i} className="mb-6 last:mb-0">
            {section.title && !collapsed && (
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--sidebar-muted))]">
                {section.title}
              </p>
            )}
            {/* Séparateur discret pour les sections sans titre en mode replié. */}
            {section.title && collapsed && i > 0 && (
              <div className="mx-2 mb-2 h-px bg-white/5" aria-hidden="true" />
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                        active
                          ? "bg-white/10 text-white shadow-sm ring-1 ring-inset ring-white/10"
                          : "text-[hsl(var(--sidebar-muted))] hover:bg-white/5 hover:text-white",
                        collapsed && "justify-center",
                      )}
                    >
                      {/* Indicateur actif : barre dégradée à gauche. */}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand-gradient"
                        />
                      )}
                      <Icon
                        className={cn(
                          "size-5 shrink-0 transition-colors",
                          active
                            ? "text-white"
                            : "text-[hsl(var(--sidebar-muted))] group-hover:text-white",
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Carte profil + bascule repli */}
      <div className="mt-auto border-t border-white/10 p-3">
        {!collapsed && (
          <div className="mb-2 flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5 ring-1 ring-inset ring-white/5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-sm font-semibold text-white">
              {ROLE_LABELS[role].charAt(0)}
            </span>
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">
                {ROLE_LABELS[role]}
              </span>
              <span className="block truncate text-[11px] text-[hsl(var(--sidebar-muted))]">
                Profil actif
              </span>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[hsl(var(--sidebar-muted))] transition-colors hover:bg-white/5 hover:text-white",
            collapsed && "justify-center",
          )}
          aria-label={
            collapsed
              ? "Déplier la barre latérale"
              : "Replier la barre latérale"
          }
          aria-pressed={collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-5" aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose className="size-5" aria-hidden="true" />
              <span>Replier</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
