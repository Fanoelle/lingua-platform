"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CardSkeleton, EmptyState } from "@/components/resource/states";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_META,
  attendancesApi,
  type AttendanceRow,
  type AttendanceStatus,
  type Session,
} from "@/lib/resources";

/** Feuille de présence d'une séance (§ 3.6) : pointage par apprenant inscrit. */
export function AttendanceSheet({
  session,
  open,
  onClose,
}: {
  session: Session;
  open: boolean;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await attendancesApi.forSession(session.id));
    } catch {
      setError("Impossible de charger la feuille de présence.");
    } finally {
      setLoading(false);
    }
  }, [session.id]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function setStatus(row: AttendanceRow, status: AttendanceStatus) {
    setSavingId(row.student);
    setError(null);
    try {
      let saved;
      if (row.id) {
        saved = await attendancesApi.update(row.id, { status });
      } else {
        saved = await attendancesApi.create({
          session: session.id,
          student: row.student,
          status,
        });
      }
      setRows((prev) =>
        prev.map((r) =>
          r.student === row.student
            ? {
                ...r,
                id: saved.id,
                status: saved.status,
                status_display: saved.status_display ?? null,
                recorded_at: saved.recorded_at ?? null,
              }
            : r,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible.");
    } finally {
      setSavingId(null);
    }
  }

  const total = rows.length;
  const pointed = rows.filter((r) => r.status !== null).length;
  const presentCount = rows.filter(
    (r) => r.status === "present" || r.status === "late",
  ).length;

  // Teinte de l'avatar selon le statut (classes statiques pour Tailwind).
  const AVATAR_TINT: Record<AttendanceStatus, string> = {
    present: "bg-success/10 text-success",
    late: "bg-warning/15 text-warning",
    excused: "bg-accent/10 text-accent",
    absent: "bg-danger/10 text-danger",
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Feuille de présence"
      description={`${session.course_title} · ${formatDateTime(session.start)}`}
      className="max-w-2xl"
    >
      {error && (
        <p role="alert" className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <CardSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Aucun apprenant inscrit"
          description="Inscrivez des apprenants au cours pour pouvoir pointer leur présence."
        />
      ) : (
        <>
          {/* Synthèse du pointage (données réelles). */}
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
            <span className="font-medium">
              {pointed}
              <span className="text-muted-foreground">/{total} pointé{total > 1 ? "s" : ""}</span>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full bg-success" aria-hidden="true" />
              {presentCount} présent{presentCount > 1 ? "s" : ""}
            </span>
          </div>

          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const meta = row.status ? ATTENDANCE_STATUS_META[row.status] : null;
              return (
                <li key={row.student} className="flex items-center gap-3 py-2.5">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      row.status
                        ? AVATAR_TINT[row.status]
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {row.student_name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{row.student_name}</p>
                    {meta ? (
                      <Badge variant={meta.variant} className="mt-0.5">
                        {meta.label}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Non pointé</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {savingId === row.student && (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
                    )}
                    <Select
                      aria-label={`Présence de ${row.student_name}`}
                      value={row.status ?? ""}
                      onChange={(e) =>
                        setStatus(row, e.target.value as AttendanceStatus)
                      }
                      className="w-40"
                    >
                      <option value="" disabled>
                        Pointer…
                      </option>
                      {ATTENDANCE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {ATTENDANCE_STATUS_META[s].label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="size-3.5 text-success" aria-hidden="true" />
        Les présences sont enregistrées automatiquement à chaque changement.
      </p>
    </Dialog>
  );
}
