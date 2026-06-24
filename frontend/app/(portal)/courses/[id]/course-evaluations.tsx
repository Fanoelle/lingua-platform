"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import { formatDate } from "@/lib/format";
import { ApiError } from "@/lib/api";
import {
  EVALUATION_KINDS,
  EVALUATION_KIND_META,
  enrollmentsApi,
  evaluationResultsApi,
  evaluationsApi,
  type Evaluation,
  type EvaluationCreate,
  type EvaluationKind,
} from "@/lib/resources";

/**
 * Section « Évaluations » d'une fiche cours (cahier des charges § 3.7).
 *
 * Liste les évaluations du cours et permet à l'équipe pédagogique d'en créer
 * et d'en saisir les notes par apprenant (sur la base des inscrits actifs).
 */
export function CourseEvaluations({
  courseId,
  canManage,
}: {
  courseId: number;
  canManage: boolean;
}) {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [grading, setGrading] = useState<Evaluation | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await evaluationsApi.list({ filters: { course: courseId } });
      setEvaluations(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card className="mt-6">
      <div className="flex items-center justify-between gap-4 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight">Évaluations</h2>
          {!loading && <Badge variant="neutral">{evaluations.length}</Badge>}
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" />
            Nouvelle évaluation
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
        ) : evaluations.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Aucune évaluation pour ce cours.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {evaluations.map((ev) => {
              const meta = EVALUATION_KIND_META[ev.kind];
              return (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{ev.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDate(ev.date)} · sur {Number(ev.max_score)} ·{" "}
                      {ev.results_count ?? ev.results.length} note(s)
                    </p>
                  </div>
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setGrading(ev)}
                    >
                      Saisir les notes
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      {createOpen && (
        <CreateEvaluationDialog
          courseId={courseId}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            void load();
          }}
        />
      )}

      {grading && (
        <GradingDialog
          evaluation={grading}
          courseId={courseId}
          onClose={() => setGrading(null)}
          onSaved={() => {
            setGrading(null);
            void load();
          }}
        />
      )}
    </Card>
  );
}

/* ──────────────────────── Création d'une évaluation ─────────────────────── */

function CreateEvaluationDialog({
  courseId,
  onClose,
  onCreated,
}: {
  courseId: number;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<EvaluationKind>("test");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [maxScore, setMaxScore] = useState("20");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError("L'intitulé est requis.");
      return;
    }
    if (Number(maxScore) <= 0) {
      setFormError("Le barème doit être strictement positif.");
      return;
    }
    const payload: EvaluationCreate = {
      course: courseId,
      title: title.trim(),
      kind,
      date,
      max_score: maxScore,
      description,
    };
    setSubmitting(true);
    try {
      await evaluationsApi.create(payload);
      onCreated();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Création impossible.");
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title="Nouvelle évaluation">
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <Field id="ev-title" label="Intitulé" required>
          <Input
            {...fieldAria("ev-title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Test unité 3, examen final…"
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field id="ev-kind" label="Type">
            <Select
              {...fieldAria("ev-kind")}
              value={kind}
              onChange={(e) => setKind(e.target.value as EvaluationKind)}
            >
              {EVALUATION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {EVALUATION_KIND_META[k].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="ev-date" label="Date">
            <Input
              {...fieldAria("ev-date")}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field id="ev-max" label="Barème" required>
            <Input
              {...fieldAria("ev-max")}
              type="number"
              min={1}
              step="0.5"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </Field>
        </div>
        <Field id="ev-desc" label="Consignes">
          <Textarea
            {...fieldAria("ev-desc")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
            Créer
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ─────────────────────────── Saisie des notes ──────────────────────────── */

interface GradeRow {
  studentId: number;
  studentName: string;
  resultId: number | null;
  score: string;
}

function GradingDialog({
  evaluation,
  courseId,
  onClose,
  onSaved,
}: {
  evaluation: Evaluation;
  courseId: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [rows, setRows] = useState<GradeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const max = Number(evaluation.max_score);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // Inscrits actifs du cours = lignes notables.
        const enr = await enrollmentsApi.list({
          filters: { course: courseId, status: "active" },
        });
        const byStudent = new Map(
          evaluation.results.map((r) => [r.student, r]),
        );
        const built: GradeRow[] = enr.results.map((e) => {
          const existing = byStudent.get(e.student);
          return {
            studentId: e.student,
            studentName: e.student_name ?? `Apprenant #${e.student}`,
            resultId: existing?.id ?? null,
            score: existing != null ? String(existing.score) : "",
          };
        });
        if (active) setRows(built);
      } catch (err) {
        if (active)
          setError(err instanceof ApiError ? err.message : "Chargement impossible.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [courseId, evaluation]);

  function setScore(studentId: number, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, score: value } : r)),
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      // Crée ou met à jour chaque note saisie (les champs vides sont ignorés).
      for (const row of rows) {
        const trimmed = row.score.trim();
        if (trimmed === "") continue;
        const score = Number(trimmed);
        if (Number.isNaN(score) || score < 0 || score > max) {
          throw new ApiError(
            400,
            `Note invalide pour ${row.studentName} (0 à ${max}).`,
          );
        }
        if (row.resultId) {
          await evaluationResultsApi.update(row.resultId, { score: trimmed });
        } else {
          await evaluationResultsApi.create({
            evaluation: evaluation.id,
            student: row.studentId,
            score: trimmed,
            comment: "",
          });
        }
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible.");
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Notes — ${evaluation.title}`}
      description={`Sur ${max}. Laissez vide pour ne pas noter un apprenant.`}
      className="max-w-xl"
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
          Chargement des inscrits…
        </p>
      ) : (
        <div className="space-y-4">
          {error && (
            <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Aucun apprenant inscrit à noter.
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {rows.map((row) => (
                <li key={row.studentId} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {row.studentName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      max={max}
                      step="0.5"
                      value={row.score}
                      onChange={(e) => setScore(row.studentId, e.target.value)}
                      aria-label={`Note de ${row.studentName}`}
                      className="h-9 w-20 text-right"
                    />
                    <span className="text-xs text-muted-foreground">/ {max}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              <X aria-hidden="true" />
              Fermer
            </Button>
            <Button onClick={handleSave} disabled={saving || rows.length === 0}>
              {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
              Enregistrer les notes
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
