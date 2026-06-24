"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  CalendarCheck,
  Wallet,
  AlertTriangle,
  UserCheck,
  GraduationCap,
  BookOpen,
  Clock,
  Sparkles,
} from "lucide-react";
import { KpiCard, type KpiCardProps, type KpiStatus } from "@/components/dashboard/kpi-card";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/resource/states";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_LABELS } from "@/lib/roles";
import { formatMoney, formatPercent, formatTime } from "@/lib/format";
import { instituteApi, statsApi, type DashboardStats } from "@/lib/resources";

function fillStatus(rate: number): KpiStatus {
  if (rate >= 75) return "good";
  if (rate >= 50) return "warning";
  return "critical";
}
function attendanceStatus(rate: number): KpiStatus {
  if (rate >= 85) return "good";
  if (rate >= 70) return "warning";
  return "critical";
}

export default function DashboardPage() {
  const { role } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [currency, setCurrency] = useState("EUR");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Les apprenants et enseignants n'ont pas accès au pilotage global :
  // on les renvoie vers leur espace personnel.
  const isManagement =
    role === "admin" || role === "staff" || role === "direction";
  useEffect(() => {
    if (role && !isManagement) router.replace("/me");
  }, [role, isManagement, router]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, settings] = await Promise.all([
        statsApi.dashboard(),
        instituteApi.get().catch(() => null),
      ]);
      setStats(s);
      if (settings) setCurrency(settings.currency || "EUR");
    } catch {
      setError("Impossible de charger les indicateurs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="mx-auto max-w-7xl">
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      </div>
    );
  }

  // Les cartes finance/assiduité ne sont construites que si l'API les fournit
  // (champs masqués par le RBAC pour les profils non managers).
  const kpis: KpiCardProps[] = stats
    ? [
        {
          title: "Remplissage des cours",
          value: formatPercent(stats.fill_rate),
          icon: CalendarCheck,
          status: fillStatus(stats.fill_rate),
          className: "lg:col-span-2",
        },
        ...(stats.revenue_month !== null
          ? [
              {
                title: "Revenus du mois",
                value: formatMoney(stats.revenue_month, currency),
                icon: Wallet,
                status: "good" as KpiStatus,
              },
            ]
          : []),
        ...(stats.unpaid_total !== null
          ? [
              {
                title: "Impayés",
                value: formatMoney(stats.unpaid_total, currency),
                icon: AlertTriangle,
                status: (Number(stats.unpaid_total) > 0
                  ? "critical"
                  : "good") as KpiStatus,
                trend:
                  stats.overdue_count && stats.overdue_count > 0
                    ? stats.overdue_count
                    : undefined,
                trendLabel:
                  stats.overdue_count && stats.overdue_count > 0
                    ? "facture(s) en retard"
                    : undefined,
              },
            ]
          : []),
        ...(stats.attendance_rate !== null
          ? [
              {
                title: "Assiduité",
                value: formatPercent(stats.attendance_rate),
                icon: UserCheck,
                status: attendanceStatus(stats.attendance_rate),
              },
            ]
          : []),
        {
          title: "Apprenants actifs",
          value: String(stats.students_active),
          icon: Users,
          status: "neutral",
        },
        {
          title: "Enseignants",
          value: String(stats.teachers_active),
          icon: GraduationCap,
          status: "neutral",
        },
      ]
    : [];

  const maxLevel = stats
    ? Math.max(1, ...stats.cefr_distribution.map((l) => l.count))
    : 1;

  return (
    <div className="animate-fade-in mx-auto max-w-7xl space-y-6">
      {/* En-tête héros */}
      <section className="relative overflow-hidden rounded-2xl bg-brand-gradient p-6 text-white shadow-lg sm:p-8">
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-20 -left-10 size-48 rounded-full bg-white/5 blur-2xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium ring-1 ring-inset ring-white/20 backdrop-blur-sm">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Vue {role ? ROLE_LABELS[role] : "—"}
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Bonjour, bienvenue sur Campus
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">
              Aperçu en temps réel de l&apos;activité de l&apos;institut.
            </p>
          </div>
          <div className="flex gap-8">
            <div>
              <p className="text-3xl font-bold tabular-nums">
                {stats?.sessions_today ?? "—"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-white/70">
                séances aujourd&apos;hui
              </p>
            </div>
            <div className="border-l border-white/20 pl-8">
              <p className="text-3xl font-bold tabular-nums">
                {stats?.students_active ?? "—"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-white/70">
                apprenants actifs
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Alerte d'absentéisme (§ 3.6) */}
      {stats && stats.at_risk_count != null && stats.at_risk_count > 0 && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
        >
          <AlertTriangle className="size-5 shrink-0 text-warning" aria-hidden="true" />
          <p>
            <span className="font-semibold">{stats.at_risk_count}</span>{" "}
            situation{stats.at_risk_count > 1 ? "s" : ""} d&apos;absentéisme
            {stats.at_risk_count > 1 ? " ont" : " a"} atteint le seuil d&apos;alerte —
            un suivi par le secrétariat est recommandé.
          </p>
        </div>
      )}

      {/* Grille KPI */}
      <section aria-label="Indicateurs clés" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Indicateurs clés
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <Card
                  key={i}
                  className="h-[132px] animate-pulse border-dashed bg-muted/30"
                />
              ))
            : kpis.map((kpi) => <KpiCard key={kpi.title} {...kpi} />)}
        </div>
      </section>

      {/* Répartition CECRL + prochaines séances */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BookOpen className="size-[1.125rem]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Répartition par niveau</h2>
                <p className="text-xs text-muted-foreground">
                  Cadre européen (CECRL)
                </p>
              </div>
            </div>
            {stats && (
              <Badge variant="primary">{stats.students_active} actifs</Badge>
            )}
          </div>
          <div className="space-y-3.5">
            {(stats?.cefr_distribution ?? []).map((l) => (
              <div key={l.level} className="flex items-center gap-3">
                <span className="w-7 text-xs font-semibold text-muted-foreground">
                  {l.level}
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-brand-gradient transition-all duration-500"
                    style={{ width: `${(l.count / maxLevel) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right text-sm font-semibold tabular-nums">
                  {l.count}
                </span>
              </div>
            ))}
            {stats && stats.cefr_distribution.every((l) => l.count === 0) && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Aucun apprenant actif évalué pour l&apos;instant.
              </p>
            )}
          </div>
        </Card>

        {/* Prochaines séances */}
        <Card className="p-5">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Clock className="size-[1.125rem]" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold">Prochaines séances</h2>
          </div>
          {stats && stats.upcoming_sessions.length > 0 ? (
            <ul className="space-y-1">
              {stats.upcoming_sessions.map((s) => (
                <li
                  key={s.id}
                  className="-mx-2 flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
                >
                  <span className="inline-flex h-fit shrink-0 items-center rounded-md bg-accent/10 px-2 py-1 text-xs font-semibold text-accent tabular-nums">
                    {formatTime(s.start)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.course}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.room}
                      {s.teacher ? ` · ${s.teacher}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Clock className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm text-muted-foreground">
                Aucune séance à venir.
              </p>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
