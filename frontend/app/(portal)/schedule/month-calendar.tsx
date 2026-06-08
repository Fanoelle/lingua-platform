"use client";

import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import type { SessionCalendar } from "@/lib/resources";

const DAY_NAMES = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Vue mensuelle : grille de 6 semaines couvrant le mois de `monthDate`.
 * Chaque jour liste ses séances (3 max + compteur), conflits surlignés.
 */
export function MonthCalendar({
  monthDate,
  sessions,
  onSelect,
}: {
  monthDate: Date;
  sessions: SessionCalendar[];
  onSelect: (session: SessionCalendar) => void;
}) {
  const today = new Date();
  const month = monthDate.getMonth();

  // Premier jour de la grille : lundi de la semaine contenant le 1er du mois.
  const first = new Date(monthDate.getFullYear(), month, 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - ((first.getDay() + 6) % 7));

  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[680px]">
        {/* En-tête jours */}
        <div className="grid grid-cols-7 border-b border-border">
          {DAY_NAMES.map((d) => (
            <div
              key={d}
              className="px-2 py-2 text-center text-xs font-medium uppercase text-muted-foreground"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Grille */}
        <div className="grid grid-cols-7">
          {cells.map((day) => {
            const inMonth = day.getMonth() === month;
            const isToday = sameDay(day, today);
            const dayuls = sessions
              .filter((s) => sameDay(new Date(s.start), day))
              .sort(
                (a, b) =>
                  new Date(a.start).getTime() - new Date(b.start).getTime(),
              );
            const shown = dayuls.slice(0, 3);
            const extra = dayuls.length - shown.length;
            const isWeekend = day.getDay() === 0 || day.getDay() === 6;
            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "min-h-[100px] border-b border-l border-border p-1.5 transition-colors [&:nth-child(7n+1)]:border-l-0",
                  !inMonth
                    ? "bg-muted/30 text-muted-foreground"
                    : isWeekend
                      ? "bg-muted/20"
                      : "",
                  isToday && "bg-primary/[0.04]",
                )}
              >
                <p
                  className={cn(
                    "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                    isToday
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {day.getDate()}
                </p>
                <div className="space-y-1">
                  {shown.map((s) => {
                    const hard = s.room_conflict || s.teacher_conflict;
                    const student = s.student_conflict && !hard;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelect(s)}
                        aria-label={`${s.course_title}, ${formatTime(s.start)}${hard ? ", conflit salle/enseignant" : student ? ", conflit apprenant" : ""}`}
                        className={cn(
                          "flex w-full items-center gap-1 truncate rounded border-l-2 px-1.5 py-0.5 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          s.status === "cancelled"
                            ? "border-l-muted-foreground/40 bg-muted text-muted-foreground line-through"
                            : "border-l-primary bg-primary/10 text-primary hover:bg-primary/20",
                          hard && "border-l-danger ring-1 ring-danger",
                          student && "border-l-warning ring-1 ring-warning",
                        )}
                      >
                        {(hard || student) && (
                          <AlertTriangle
                            className={cn(
                              "size-3 shrink-0",
                              hard ? "text-danger" : "text-warning",
                            )}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          <span className="font-semibold tabular-nums">
                            {formatTime(s.start)}
                          </span>{" "}
                          {s.course_title}
                        </span>
                      </button>
                    );
                  })}
                  {extra > 0 && (
                    <p className="px-1.5 text-[11px] font-medium text-muted-foreground">
                      +{extra} autre{extra > 1 ? "s" : ""}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
