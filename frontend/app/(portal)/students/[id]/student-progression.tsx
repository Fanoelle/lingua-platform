"use client";

import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Loader2, Plus, TrendingUp } from "lucide-react";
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
  CEFR_LEVELS,
  CEFR_LEVEL_META,
  SKILLS,
  SKILL_LABELS,
  levelChangesApi,
  skillAssessmentsApi,
  evaluationResultsApi,
  type CefrLevel,
  type EvaluationResult,
  type LevelChange,
  type Skill,
  type SkillAssessment,
} from "@/lib/resources";

/**
 * Section « Progression » d'une fiche apprenant (cahier des charges § 3.7).
 *
 * Synthétise le niveau atteint par compétence (dernière évaluation de chaque
 * compétence), l'historique des notes d'évaluation et les passages de niveau
 * CECRL. Permet à l'équipe pédagogique de saisir une compétence et d'acter un
 * passage de niveau (qui met à jour le niveau courant de l'apprenant).
 */
export function StudentProgression({
  studentId,
  currentLevel,
  canManage,
  onLevelChanged,
}: {
  studentId: number;
  currentLevel: CefrLevel | null;
  canManage: boolean;
  onLevelChanged?: () => void;
}) {
  const [skills, setSkills] = useState<SkillAssessment[]>([]);
  const [results, setResults] = useState<EvaluationResult[]>([]);
  const [changes, setChanges] = useState<LevelChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [skillOpen, setSkillOpen] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, r, c] = await Promise.all([
        skillAssessmentsApi.list({ filters: { student: studentId } }),
        evaluationResultsApi.list({ filters: { student: studentId } }),
        levelChangesApi.list({ filters: { student: studentId } }),
      ]);
      setSkills(s.results);
      setResults(r.results);
      setChanges(c.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Dernier niveau évalué par compétence (les listes sont triées par date desc).
  const latestBySkill = new Map<Skill, SkillAssessment>();
  for (const a of skills) {
    if (!latestBySkill.has(a.skill)) latestBySkill.set(a.skill, a);
  }

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight">Progression</h2>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setSkillOpen(true)}>
              <Plus aria-hidden="true" />
              Compétence
            </Button>
            <Button size="sm" onClick={() => setLevelOpen(true)}>
              <GraduationCap aria-hidden="true" />
              Faire évoluer le niveau
            </Button>
          </div>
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
        ) : (
          <div className="space-y-6">
            {/* Niveau par compétence */}
            <section>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Niveau par compétence
              </h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SKILLS.map((skill) => {
                  const a = latestBySkill.get(skill);
                  return (
                    <div
                      key={skill}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                    >
                      <dt className="text-sm">{SKILL_LABELS[skill]}</dt>
                      <dd>
                        {a ? (
                          <Badge variant={CEFR_LEVEL_META[a.level].variant}>
                            {a.level}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Non évaluée
                          </span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>

            {/* Dernières notes */}
            <section>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Dernières évaluations
              </h3>
              {results.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucune note enregistrée.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {results.slice(0, 6).map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center gap-3 py-2 first:pt-0"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {formatDate(r.recorded_at)}
                      </span>
                      <span className="text-sm font-medium tabular-nums">
                        {Number(r.score)}/{Number(r.max_score)}
                      </span>
                      {typeof r.percentage === "number" && (
                        <Badge
                          variant={
                            r.percentage >= 50 ? "success" : "warning"
                          }
                        >
                          {r.percentage}%
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Historique des passages de niveau */}
            <section>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Passages de niveau
              </h3>
              {changes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucun passage de niveau enregistré.
                </p>
              ) : (
                <ul className="space-y-2">
                  {changes.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">
                        {formatDate(c.date)}
                      </span>
                      <Badge variant="neutral">{c.from_level || "—"}</Badge>
                      <span aria-hidden="true">→</span>
                      <Badge variant={CEFR_LEVEL_META[c.to_level].variant}>
                        {c.to_level}
                      </Badge>
                      {c.reason && (
                        <span className="truncate text-xs text-muted-foreground">
                          {c.reason}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </CardContent>

      {skillOpen && (
        <SkillDialog
          studentId={studentId}
          onClose={() => setSkillOpen(false)}
          onSaved={() => {
            setSkillOpen(false);
            void load();
          }}
        />
      )}

      {levelOpen && (
        <LevelChangeDialog
          studentId={studentId}
          currentLevel={currentLevel}
          onClose={() => setLevelOpen(false)}
          onSaved={() => {
            setLevelOpen(false);
            void load();
            onLevelChanged?.();
          }}
        />
      )}
    </Card>
  );
}

/* ─────────────────────── Saisie d'une compétence ───────────────────────── */

function SkillDialog({
  studentId,
  onClose,
  onSaved,
}: {
  studentId: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [skill, setSkill] = useState<Skill>("oral_expression");
  const [level, setLevel] = useState<CefrLevel>("A1");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await skillAssessmentsApi.create({
        student: studentId,
        skill,
        level,
        date,
        comment,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible.");
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title="Évaluer une compétence">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="sk-skill" label="Compétence">
            <Select
              {...fieldAria("sk-skill")}
              value={skill}
              onChange={(e) => setSkill(e.target.value as Skill)}
            >
              {SKILLS.map((s) => (
                <option key={s} value={s}>
                  {SKILL_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="sk-level" label="Niveau CECRL">
            <Select
              {...fieldAria("sk-level")}
              value={level}
              onChange={(e) => setLevel(e.target.value as CefrLevel)}
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="sk-date" label="Date">
          <Input
            {...fieldAria("sk-date")}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field id="sk-comment" label="Commentaire">
          <Textarea
            {...fieldAria("sk-comment")}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            Enregistrer
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/* ────────────────────────── Passage de niveau ──────────────────────────── */

function LevelChangeDialog({
  studentId,
  currentLevel,
  onClose,
  onSaved,
}: {
  studentId: number;
  currentLevel: CefrLevel | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [toLevel, setToLevel] = useState<CefrLevel>(currentLevel ?? "A1");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (currentLevel && toLevel === currentLevel) {
      setError("Le nouveau niveau doit différer du niveau actuel.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await levelChangesApi.create({
        student: studentId,
        from_level: currentLevel ?? "",
        to_level: toLevel,
        date,
        reason,
      });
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
      title="Faire évoluer le niveau"
      description="Met à jour le niveau CECRL courant de l'apprenant."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Niveau actuel :{" "}
          {currentLevel ? (
            <Badge variant={CEFR_LEVEL_META[currentLevel].variant}>
              {currentLevel}
            </Badge>
          ) : (
            "non évalué"
          )}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="lv-to" label="Nouveau niveau" required>
            <Select
              {...fieldAria("lv-to")}
              value={toLevel}
              onChange={(e) => setToLevel(e.target.value as CefrLevel)}
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="lv-date" label="Date">
            <Input
              {...fieldAria("lv-date")}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <Field id="lv-reason" label="Motif">
          <Textarea
            {...fieldAria("lv-reason")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="Validation des acquis, examen réussi…"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            Acter le passage
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
