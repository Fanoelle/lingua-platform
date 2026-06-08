"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/resource/field";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { datetimeLocalToISO, toDatetimeLocal } from "@/lib/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  SESSION_STATUSES,
  SESSION_STATUS_META,
  coursesApi,
  roomsApi,
  sessionsApi,
  teachersApi,
  type ConflictReport,
  type Course,
  type Room,
  type Session,
  type SessionStatus,
  type Teacher,
} from "@/lib/resources";

interface FormValues {
  course: number | "";
  teacher: number | "";
  room: number | "";
  start: string;
  end: string;
  status: SessionStatus;
  notes: string;
}

function initialValues(initial?: Session | null, defaultStart?: Date): FormValues {
  if (initial) {
    return {
      course: initial.course,
      teacher: initial.teacher ?? "",
      room: initial.room ?? "",
      start: toDatetimeLocal(new Date(initial.start)),
      end: toDatetimeLocal(new Date(initial.end)),
      status: initial.status,
      notes: initial.notes,
    };
  }
  const start = defaultStart ?? new Date();
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    course: "",
    teacher: "",
    room: "",
    start: toDatetimeLocal(start),
    end: toDatetimeLocal(end),
    status: "planned",
    notes: "",
  };
}

/** Création / édition d'une séance, avec contrôle des conflits en direct (§ 3.4). */
export function SessionDialog({
  open,
  initial,
  defaultStart,
  onClose,
  onSaved,
}: {
  open: boolean;
  initial?: Session | null;
  defaultStart?: Date;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<FormValues>(() =>
    initialValues(initial, defaultStart),
  );
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [conflicts, setConflicts] = useState<ConflictReport | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Réinitialise le formulaire à chaque ouverture.
  useEffect(() => {
    if (open) {
      setValues(initialValues(initial, defaultStart));
      setConflicts(null);
      setError(null);
    }
  }, [open, initial, defaultStart]);

  // Charge les référentiels (cours / enseignants / salles) une fois.
  useEffect(() => {
    if (!open) return;
    void (async () => {
      const [c, t, r] = await Promise.all([
        coursesApi.list({ filters: { is_active: true } }),
        teachersApi.list({ filters: { is_active: true } }),
        roomsApi.list({ filters: { is_active: true } }),
      ]);
      setCourses(c.results);
      setTeachers(t.results);
      setRooms(r.results);
    })().catch(() => setError("Impossible de charger les référentiels."));
  }, [open]);

  const set = useCallback(<K extends keyof FormValues>(k: K, v: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
  }, []);

  // Clé de déclenchement du contrôle de conflits (debouncé).
  const conflictKey = useMemo(
    () =>
      JSON.stringify([
        values.course,
        values.teacher,
        values.room,
        values.start,
        values.end,
      ]),
    [values.course, values.teacher, values.room, values.start, values.end],
  );
  const debouncedKey = useDebouncedValue(conflictKey, 400);

  useEffect(() => {
    if (!open || !values.course || !values.start || !values.end) {
      setConflicts(null);
      return;
    }
    let cancelled = false;
    void sessionsApi
      .checkConflicts({
        course: Number(values.course),
        teacher: values.teacher ? Number(values.teacher) : null,
        room: values.room ? Number(values.room) : null,
        start: datetimeLocalToISO(values.start),
        end: datetimeLocalToISO(values.end),
        id: initial?.id,
      })
      .then((report) => {
        if (!cancelled) setConflicts(report);
      })
      .catch(() => {
        /* contrôle non bloquant : on ignore une erreur réseau ponctuelle */
      });
    return () => {
      cancelled = true;
    };
    // `debouncedKey` encode déjà course/teacher/room/start/end ; on ajoute
    // l'id édité pour exclure la bonne séance si le dialogue est réutilisé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKey, open, initial?.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.course) {
      setError("Sélectionnez un cours.");
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      course: Number(values.course),
      teacher: values.teacher ? Number(values.teacher) : null,
      room: values.room ? Number(values.room) : null,
      start: datetimeLocalToISO(values.start),
      end: datetimeLocalToISO(values.end),
      status: values.status,
      notes: values.notes,
    };
    try {
      if (initial) await sessionsApi.update(initial.id, payload);
      else await sessionsApi.create(payload);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const data = err.data as Record<string, unknown>;
        const first = Object.values(data)[0];
        setError(Array.isArray(first) ? String(first[0]) : String(first));
      } else {
        setError(err instanceof ApiError ? err.message : "Enregistrement impossible.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? "Modifier la séance" : "Nouvelle séance"}
      description="Renseignez le cours, l'horaire et l'affectation."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <Field id="sess-course" label="Cours" required>
          <Select
            {...fieldAria("sess-course")}
            value={values.course}
            onChange={(e) =>
              set("course", e.target.value ? Number(e.target.value) : "")
            }
            required
          >
            <option value="">Sélectionner…</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} [{c.level}]
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="sess-start" label="Début" required>
            <Input
              {...fieldAria("sess-start")}
              type="datetime-local"
              value={values.start}
              onChange={(e) => set("start", e.target.value)}
              required
            />
          </Field>
          <Field id="sess-end" label="Fin" required>
            <Input
              {...fieldAria("sess-end")}
              type="datetime-local"
              value={values.end}
              onChange={(e) => set("end", e.target.value)}
              required
            />
          </Field>
          <Field id="sess-teacher" label="Enseignant">
            <Select
              {...fieldAria("sess-teacher")}
              value={values.teacher}
              onChange={(e) =>
                set("teacher", e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">Non affecté</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.first_name} {t.last_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="sess-room" label="Salle">
            <Select
              {...fieldAria("sess-room")}
              value={values.room}
              onChange={(e) =>
                set("room", e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">À distance</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.capacity} pl.)
                </option>
              ))}
            </Select>
          </Field>
          <Field id="sess-status" label="Statut">
            <Select
              {...fieldAria("sess-status")}
              value={values.status}
              onChange={(e) => set("status", e.target.value as SessionStatus)}
            >
              {SESSION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SESSION_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field id="sess-notes" label="Remarques">
          <Textarea
            {...fieldAria("sess-notes")}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={2}
          />
        </Field>

        {/* Signalement des conflits (§ 3.4) */}
        {conflicts && (conflicts.has_blocking || conflicts.has_warning) && (
          <div
            role="status"
            className={cn(
              "rounded-lg border p-3",
              conflicts.has_blocking
                ? "border-danger/30 bg-danger/5"
                : "border-warning/40 bg-warning/5",
            )}
          >
            <p
              className={cn(
                "flex items-center gap-2 text-sm font-semibold",
                conflicts.has_blocking ? "text-danger" : "text-warning",
              )}
            >
              {conflicts.has_blocking ? (
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="size-4 shrink-0" aria-hidden="true" />
              )}
              {conflicts.has_blocking
                ? "Conflit bloquant détecté"
                : "Chevauchement signalé"}
            </p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {conflicts.room.map((r) => (
                <li key={`r${r.session_id}`} className="flex gap-1.5">
                  <span className="text-danger" aria-hidden="true">
                    •
                  </span>
                  Salle déjà réservée : {r.label}
                </li>
              ))}
              {conflicts.teacher.map((t) => (
                <li key={`t${t.session_id}`} className="flex gap-1.5">
                  <span className="text-danger" aria-hidden="true">
                    •
                  </span>
                  Enseignant déjà affecté : {t.label}
                </li>
              ))}
              {conflicts.students.map((s, i) => (
                <li key={`s${i}`} className="flex gap-1.5">
                  <span className="text-warning" aria-hidden="true">
                    •
                  </span>
                  {s.student} suit aussi « {s.course} » sur ce créneau
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {initial ? "Enregistrer" : "Créer la séance"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
