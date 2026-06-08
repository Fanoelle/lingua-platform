"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader } from "@/components/resource/page-header";
import { ErrorState, TableSkeleton } from "@/components/resource/states";
import { useAuth } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/format";
import {
  SESSION_STATUS_META,
  sessionsApi,
  type SessionCalendar,
} from "@/lib/resources";
import { WeekCalendar } from "./week-calendar";
import { MonthCalendar } from "./month-calendar";
import { SessionDialog } from "./session-dialog";
import { AttendanceSheet } from "./attendance-sheet";

/** Lundi de la semaine contenant `d`. */
function mondayOf(d: Date): Date {
  const date = new Date(d);
  const diff = (date.getDay() + 6) % 7; // 0 = lundi
  date.setDate(date.getDate() - diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d: Date, n: number): Date {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

function addMonths(d: Date, n: number): Date {
  const date = new Date(d);
  date.setMonth(date.getMonth() + n);
  return date;
}

/** Premier jour de la grille mensuelle (lundi ≤ 1er du mois). */
function monthGridStart(d: Date): Date {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  return start;
}

const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

type DialogState =
  | { type: "none" }
  | { type: "new"; start?: Date }
  | { type: "detail"; session: SessionCalendar }
  | { type: "edit"; session: SessionCalendar }
  | { type: "attendance"; session: SessionCalendar };

export default function SchedulePage() {
  const { role } = useAuth();
  const canManage = role === "admin" || role === "staff";
  const canAttend = canManage || role === "teacher";

  const [current, setCurrent] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [view, setView] = useState<"week" | "day" | "month">("week");
  const [sessions, setSessions] = useState<SessionCalendar[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>({ type: "none" });

  // Jours rendus par la grille semaine/jour (la vue mois gère sa propre grille).
  const weekDays = useMemo(() => {
    if (view === "day") return [current];
    const monday = mondayOf(current);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [current, view]);

  // Fenêtre temporelle à charger depuis l'API selon la vue.
  const fetchRange = useMemo(() => {
    if (view === "month") {
      const from = monthGridStart(current);
      return { from, to: addDays(from, 42) };
    }
    const from = new Date(weekDays[0]);
    from.setHours(0, 0, 0, 0);
    return { from, to: addDays(weekDays[weekDays.length - 1], 1) };
  }, [view, current, weekDays]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const to = new Date(fetchRange.to);
      to.setHours(0, 0, 0, 0);
      setSessions(
        await sessionsApi.calendar(
          fetchRange.from.toISOString(),
          to.toISOString(),
        ),
      );
    } catch {
      setError("Impossible de charger le planning.");
    } finally {
      setLoading(false);
    }
  }, [fetchRange]);

  useEffect(() => {
    void load();
  }, [load]);

  function navigate(direction: 1 | -1) {
    setCurrent((c) =>
      view === "month"
        ? addMonths(c, direction)
        : addDays(c, direction * (view === "day" ? 1 : 7)),
    );
  }
  const hardConflictCount = sessions.filter(
    (s) => s.room_conflict || s.teacher_conflict,
  ).length;
  const softConflictCount = sessions.filter(
    (s) => s.student_conflict && !(s.room_conflict || s.teacher_conflict),
  ).length;
  const hasAnyConflict = hardConflictCount > 0 || softConflictCount > 0;

  const rangeLabel =
    view === "month"
      ? `${MONTHS[current.getMonth()]} ${current.getFullYear()}`
      : view === "day"
        ? `${current.getDate()} ${MONTHS[current.getMonth()]} ${current.getFullYear()}`
        : (() => {
            const monday = mondayOf(current);
            const sunday = addDays(monday, 6);
            return `${monday.getDate()} ${MONTHS[monday.getMonth()]} – ${sunday.getDate()} ${MONTHS[sunday.getMonth()]} ${sunday.getFullYear()}`;
          })();

  async function deleteSession(session: SessionCalendar) {
    if (!window.confirm("Supprimer cette séance ?")) return;
    try {
      await sessionsApi.remove(session.id);
      setDialog({ type: "none" });
      await load();
    } catch {
      setError("Suppression impossible.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <PageHeader
        title="Planning"
        description="Consultez et organisez les séances. Les conflits d'affectation sont signalés automatiquement."
        actions={
          canManage ? (
            <Button onClick={() => setDialog({ type: "new" })}>
              <Plus aria-hidden="true" />
              Nouvelle séance
            </Button>
          ) : undefined
        }
      />

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-border">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Période précédente"
                className="flex size-9 items-center justify-center rounded-l-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span className="h-9 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Période suivante"
                className="flex size-9 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const d = new Date();
                d.setHours(0, 0, 0, 0);
                setCurrent(d);
              }}
            >
              Aujourd&apos;hui
            </Button>
            <p className="flex items-center gap-2 text-sm font-semibold capitalize">
              <CalendarDays className="size-4 text-primary" aria-hidden="true" />
              {rangeLabel}
            </p>
          </div>

          <Tabs
            items={[
              { value: "month", label: "Mois" },
              { value: "week", label: "Semaine" },
              { value: "day", label: "Jour" },
            ]}
            value={view}
            onChange={(v) => setView(v as "week" | "day" | "month")}
          />
        </div>

        {/* Légende des conflits (couleur toujours doublée d'un libellé). */}
        {!loading && !error && hasAnyConflict && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-border bg-muted/30 px-4 py-2.5 text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">
              Conflits
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2.5 rounded-full bg-danger ring-2 ring-danger/20"
                aria-hidden="true"
              />
              Salle / enseignant
              <span className="font-semibold tabular-nums text-foreground">
                {hardConflictCount}
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2.5 rounded-full bg-warning ring-2 ring-warning/20"
                aria-hidden="true"
              />
              Apprenant
              <span className="font-semibold tabular-nums text-foreground">
                {softConflictCount}
              </span>
            </span>
          </div>
        )}

        <div className="p-4">
          {loading ? (
            <TableSkeleton rows={8} cols={7} />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : view === "month" ? (
            <MonthCalendar
              monthDate={current}
              sessions={sessions}
              onSelect={(session) => setDialog({ type: "detail", session })}
            />
          ) : (
            <WeekCalendar
              days={weekDays}
              sessions={sessions}
              onSelect={(session) => setDialog({ type: "detail", session })}
            />
          )}
        </div>
      </Card>

      {/* Création / édition */}
      <SessionDialog
        open={dialog.type === "new" || dialog.type === "edit"}
        initial={dialog.type === "edit" ? dialog.session : null}
        defaultStart={dialog.type === "new" ? dialog.start : undefined}
        onClose={() => setDialog({ type: "none" })}
        onSaved={async () => {
          setDialog({ type: "none" });
          await load();
        }}
      />

      {/* Feuille de présence */}
      {dialog.type === "attendance" && (
        <AttendanceSheet
          session={dialog.session}
          open
          onClose={() => setDialog({ type: "none" })}
        />
      )}

      {/* Détail d'une séance */}
      <Dialog
        open={dialog.type === "detail"}
        onClose={() => setDialog({ type: "none" })}
        title={dialog.type === "detail" ? (dialog.session.course_title ?? "Séance") : "Séance"}
        description={
          dialog.type === "detail" ? formatDateTime(dialog.session.start) : undefined
        }
      >
        {dialog.type === "detail" && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-border bg-muted/30 p-4 text-sm">
              <div className="col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Horaire
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {formatDateTime(dialog.session.start)} →{" "}
                  {formatDateTime(dialog.session.end)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Enseignant
                </dt>
                <dd className="mt-1">
                  {dialog.session.teacher_name ?? (
                    <span className="text-muted-foreground">Non affecté</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Salle
                </dt>
                <dd className="mt-1">
                  {dialog.session.room_name ?? (
                    <span className="text-muted-foreground">À distance</span>
                  )}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Statut
                </dt>
                <dd className="mt-1">
                  <Badge variant={SESSION_STATUS_META[dialog.session.status].variant}>
                    {SESSION_STATUS_META[dialog.session.status].label}
                  </Badge>
                </dd>
              </div>
            </dl>

            {(dialog.session.room_conflict || dialog.session.teacher_conflict) && (
              <p className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm font-medium text-danger">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                Conflit d&apos;affectation détecté sur ce créneau.
              </p>
            )}

            {dialog.session.notes && (
              <p className="whitespace-pre-line rounded-lg bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
                {dialog.session.notes}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {canAttend && (
                <Button
                  variant="outline"
                  onClick={() =>
                    setDialog({ type: "attendance", session: dialog.session })
                  }
                >
                  <ClipboardCheck aria-hidden="true" />
                  Présences
                </Button>
              )}
              {canManage && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setDialog({ type: "edit", session: dialog.session })}
                  >
                    <Pencil aria-hidden="true" />
                    Modifier
                  </Button>
                  <Button variant="danger" onClick={() => deleteSession(dialog.session)}>
                    <Trash2 aria-hidden="true" />
                    Supprimer
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
