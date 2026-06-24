"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import { ApiError } from "@/lib/api";
import {
  ENROLLMENT_STATUS_META,
  PRICING_MODE_LABELS,
  TARIFF_MODES,
  coursesApi,
  enrollmentsApi,
  type Course,
  type Enrollment,
  type EnrollmentCreate,
  type TariffMode,
} from "@/lib/resources";

/**
 * Section « Inscriptions » d'une fiche apprenant (cahier des charges § 3.5).
 *
 * Liste les inscriptions de l'apprenant et permet de l'inscrire à un cours
 * (formule tarifaire, réduction, bourse, remarques). Le backend bascule
 * automatiquement l'inscription en liste d'attente si le cours est complet :
 * on le signale dans l'UI après création.
 */
export function StudentEnrollments({
  studentId,
  canManage,
}: {
  studentId: number;
  canManage: boolean;
}) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Enrollment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await enrollmentsApi.list({ filters: { student: studentId } });
      setEnrollments(res.results);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Chargement impossible.",
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Cours déjà suivis (hors annulés) : on ne les repropose pas à l'inscription.
  const activeCourseIds = new Set(
    enrollments
      .filter((e) => e.status !== "cancelled")
      .map((e) => e.course),
  );

  return (
    <Card className="mt-6">
      <div className="flex items-center justify-between gap-4 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <BookOpen className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight">Inscriptions</h2>
          {!loading && (
            <Badge variant="neutral">{enrollments.length}</Badge>
          )}
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus aria-hidden="true" />
            Inscrire à un cours
          </Button>
        )}
      </div>

      <CardContent className="pt-5">
        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
            Chargement…
          </p>
        ) : error ? (
          <div className="py-6 text-center">
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Réessayer
            </Button>
          </div>
        ) : enrollments.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Aucune inscription pour le moment.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {enrollments.map((enr) => {
              const meta = ENROLLMENT_STATUS_META[enr.status];
              const discount = Number(enr.discount_percent) || 0;
              return (
                <li
                  key={enr.id}
                  className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {enr.course_title ?? `Cours #${enr.course}`}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {PRICING_MODE_LABELS[enr.pricing_mode]}
                      {discount > 0 && ` · −${discount} %`}
                      {enr.scholarship && " · Bourse"}
                    </p>
                  </div>
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Désinscrire"
                      onClick={() => setToDelete(enr)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      {dialogOpen && (
        <EnrollDialog
          studentId={studentId}
          excludedCourseIds={activeCourseIds}
          onClose={() => setDialogOpen(false)}
          onCreated={() => {
            setDialogOpen(false);
            void load();
          }}
        />
      )}

      <Dialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        title="Désinscrire de ce cours ?"
        description={toDelete?.course_title ?? undefined}
      >
        <DeleteEnrollmentBody
          enrollment={toDelete}
          onCancel={() => setToDelete(null)}
          onDeleted={() => {
            setToDelete(null);
            void load();
          }}
        />
      </Dialog>
    </Card>
  );
}

/* ─────────────────────────── Dialog d'inscription ──────────────────────── */

function EnrollDialog({
  studentId,
  excludedCourseIds,
  onClose,
  onCreated,
}: {
  studentId: number;
  excludedCourseIds: Set<number>;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [course, setCourse] = useState("");
  const [pricingMode, setPricingMode] = useState<TariffMode>("session");
  const [discount, setDiscount] = useState("0");
  const [scholarship, setScholarship] = useState(false);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [waitlisted, setWaitlisted] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await coursesApi.list({ filters: { is_active: true } });
        if (active) setCourses(res.results);
      } catch {
        /* la liste reste vide ; le formulaire signalera l'absence d'options */
      } finally {
        if (active) setLoadingCourses(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const available = courses.filter((c) => !excludedCourseIds.has(c.id));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!course) {
      setFormError("Veuillez choisir un cours.");
      return;
    }
    const pct = Number(discount);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      setFormError("La réduction doit être comprise entre 0 et 100 %.");
      return;
    }

    const payload: EnrollmentCreate = {
      student: studentId,
      course: Number(course),
      status: "active",
      pricing_mode: pricingMode,
      discount_percent: pct,
      scholarship,
      notes,
    };

    setSubmitting(true);
    try {
      const created = await enrollmentsApi.create(payload);
      // Le backend peut avoir basculé en liste d'attente (cours complet).
      if (created.status === "waitlist") {
        setWaitlisted(true);
      } else {
        onCreated();
      }
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Inscription impossible.",
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Inscrire à un cours"
      description="L'inscription bascule en liste d'attente si le cours est complet."
    >
      {waitlisted ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-lg bg-warning/10 px-4 py-3 text-sm text-warning-foreground"
          >
            <p className="font-medium text-warning">Placé en liste d&apos;attente</p>
            <p className="mt-1 text-muted-foreground">
              Le cours est complet : l&apos;apprenant a été ajouté à la liste
              d&apos;attente et sera inscrit dès qu&apos;une place se libère.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={onCreated}>Terminé</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {formError}
            </p>
          )}

          <Field id="enr-course" label="Cours" required>
            <Select
              {...fieldAria("enr-course")}
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              disabled={loadingCourses}
            >
              <option value="">
                {loadingCourses
                  ? "Chargement des cours…"
                  : available.length === 0
                    ? "Aucun cours disponible"
                    : "Choisir un cours…"}
              </option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} — {c.level}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="enr-mode" label="Formule tarifaire" required>
              <Select
                {...fieldAria("enr-mode")}
                value={pricingMode}
                onChange={(e) => setPricingMode(e.target.value as TariffMode)}
              >
                {TARIFF_MODES.map((m) => (
                  <option key={m} value={m}>
                    {PRICING_MODE_LABELS[m]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="enr-discount" label="Réduction (%)" hint="0 à 100">
              <Input
                {...fieldAria("enr-discount")}
                type="number"
                min={0}
                max={100}
                step={1}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={scholarship}
              onChange={(e) => setScholarship(e.target.checked)}
              className="size-4 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
            />
            Bénéficie d&apos;une bourse
          </label>

          <Field id="enr-notes" label="Remarques">
            <Textarea
              {...fieldAria("enr-notes")}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Conditions particulières, échéancier…"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Annuler
            </Button>
            <Button type="submit" disabled={submitting || available.length === 0}>
              {submitting && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              Inscrire
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/* ────────────────────────── Désinscription ─────────────────────────────── */

function DeleteEnrollmentBody({
  enrollment,
  onCancel,
  onDeleted,
}: {
  enrollment: Enrollment | null;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!enrollment) return;
    setDeleting(true);
    setError(null);
    try {
      await enrollmentsApi.remove(enrollment.id);
      onDeleted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible.");
      setDeleting(false);
    }
  }

  return (
    <>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        L&apos;inscription sera définitivement retirée. Si une liste d&apos;attente
        existe, pensez à y faire monter le prochain apprenant.
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={deleting}>
          Annuler
        </Button>
        <Button variant="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 aria-hidden="true" />
          )}
          Désinscrire
        </Button>
      </div>
    </>
  );
}
