"use client";

import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import { SESSION_STATUS_META, type SessionCalendar } from "@/lib/resources";

const START_HOUR = 8;
const END_HOUR = 21;
const HOUR_PX = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

const DAY_NAMES = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Minutes écoulées depuis START_HOUR (bornées à la fenêtre visible). */
function offsetMinutes(d: Date): number {
  return (d.getHours() - START_HOUR) * 60 + d.getMinutes();
}

/** Position verticale (px) de l'instant `now` si dans la fenêtre visible. */
function nowTop(now: Date): number | null {
  const min = offsetMinutes(now);
  if (min < 0 || min > (END_HOUR - START_HOUR) * 60) return null;
  return (min / 60) * HOUR_PX;
}

interface Positioned {
  session: SessionCalendar;
  top: number;
  height: number;
  lane: number;
  lanes: number;
}

/** Assigne des « voies » aux séances qui se chevauchent dans une journée. */
function layoutDay(sessions: SessionCalendar[]): Positioned[] {
  const sorted = [...sessions].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  );
  const laneEnds: number[] = [];
  const placed = sorted.map((session) => {
    const start = new Date(session.start);
    const end = new Date(session.end);
    const startMin = Math.max(offsetMinutes(start), 0);
    const endMin = Math.min(offsetMinutes(end), (END_HOUR - START_HOUR) * 60);
    let lane = laneEnds.findIndex((e) => e <= start.getTime());
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end.getTime());
    } else {
      laneEnds[lane] = end.getTime();
    }
    return {
      session,
      top: (startMin / 60) * HOUR_PX,
      height: Math.max(((endMin - startMin) / 60) * HOUR_PX, 26),
      lane,
      lanes: 1,
    };
  });
  const totalLanes = Math.max(1, laneEnds.length);
  placed.forEach((p) => (p.lanes = totalLanes));
  return placed;
}

/**
 * Grille calendrier (jour ou semaine). Les séances sont positionnées par
 * heure ; les conflits salle/enseignant sont surlignés en rouge (la couleur
 * est doublée d'une icône/d'un libellé côté détail).
 */
export function WeekCalendar({
  days,
  sessions,
  onSelect,
}: {
  days: Date[];
  sessions: SessionCalendar[];
  onSelect: (session: SessionCalendar) => void;
}) {
  const today = new Date();

  return (
    <div className="overflow-x-auto">
      <div
        className="min-w-[680px]"
        style={{ display: "grid", gridTemplateColumns: `3.5rem repeat(${days.length}, 1fr)` }}
      >
        {/* En-tête : coin + jours */}
        <div className="sticky top-0 z-10 border-b border-border bg-card" />
        {days.map((day) => {
          const isToday = sameDay(day, today);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "sticky top-0 z-10 border-b border-l border-border bg-card px-2 py-2 text-center",
                isToday && "bg-primary/5",
              )}
            >
              <p className="text-xs font-medium uppercase text-muted-foreground">
                {DAY_NAMES[(day.getDay() + 6) % 7]}
              </p>
              <p
                className={cn(
                  "mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {day.getDate()}
              </p>
            </div>
          );
        })}

        {/* Gouttière des heures */}
        <div className="relative">
          {HOURS.map((h) => (
            <div
              key={h}
              style={{ height: HOUR_PX }}
              className="relative -top-2 pr-2 text-right text-[11px] tabular-nums text-muted-foreground"
            >
              {h}:00
            </div>
          ))}
        </div>

        {/* Colonnes des jours */}
        {days.map((day) => {
          const dayShort = sessions.filter((s) => sameDay(new Date(s.start), day));
          const positioned = layoutDay(dayShort);
          const isToday = sameDay(day, today);
          const nowLine = isToday ? nowTop(today) : null;
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "relative border-l border-border",
                isToday && "bg-primary/[0.03]",
              )}
              style={{ height: HOURS.length * HOUR_PX }}
            >
              {/* Lignes horaires */}
              {HOURS.map((h) => (
                <div
                  key={h}
                  style={{ height: HOUR_PX }}
                  className="border-b border-border/60"
                />
              ))}

              {/* Indicateur d'heure courante (aujourd'hui uniquement). */}
              {nowLine !== null && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                  style={{ top: nowLine }}
                  aria-hidden="true"
                >
                  <span className="size-2 -translate-x-1/2 rounded-full bg-danger shadow-sm" />
                  <span className="h-px flex-1 bg-danger/70" />
                </div>
              )}

              {/* Séances */}
              {positioned.map(({ session, top, height, lane, lanes }) => {
                const meta = SESSION_STATUS_META[session.status];
                const hardConflict =
                  session.room_conflict || session.teacher_conflict;
                const studentConflict =
                  session.student_conflict && !hardConflict;
                const conflictLabel = hardConflict
                  ? "Conflit salle/enseignant"
                  : studentConflict
                    ? "Conflit apprenant"
                    : "";
                const widthPct = 100 / lanes;
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onSelect(session)}
                    aria-label={`${session.course_title}, ${meta.label}, ${formatTime(session.start)}–${formatTime(session.end)}, ${session.room_name ?? "à distance"}${conflictLabel ? `, ${conflictLabel}` : ""}`}
                    style={{
                      top,
                      height,
                      left: `calc(${lane * widthPct}% + 2px)`,
                      width: `calc(${widthPct}% - 4px)`,
                    }}
                    className={cn(
                      "group absolute overflow-hidden rounded-md border-l-2 p-1.5 text-left text-xs shadow-sm transition-all hover:z-20 hover:shadow-md focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      session.status === "cancelled"
                        ? "border-l-muted-foreground/40 bg-muted text-muted-foreground line-through"
                        : meta.variant === "success"
                          ? "border-l-success bg-success/10 hover:bg-success/15"
                          : "border-l-primary bg-primary/10 hover:bg-primary/15",
                      hardConflict && "ring-2 ring-danger ring-offset-1 ring-offset-card",
                      studentConflict && "ring-2 ring-warning ring-offset-1 ring-offset-card",
                    )}
                  >
                    <span className="block truncate font-semibold leading-tight">
                      {session.course_title}
                    </span>
                    <span className="block truncate text-[10px] opacity-80">
                      {formatTime(session.start)} · {session.room_name ?? "À distance"}
                    </span>
                    {conflictLabel ? (
                      <span
                        className={cn(
                          "mt-0.5 flex items-center gap-0.5 truncate text-[10px] font-semibold",
                          hardConflict ? "text-danger" : "text-warning",
                        )}
                      >
                        <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                        {conflictLabel}
                      </span>
                    ) : (
                      <span className="block truncate text-[10px] font-medium opacity-70">
                        {meta.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
