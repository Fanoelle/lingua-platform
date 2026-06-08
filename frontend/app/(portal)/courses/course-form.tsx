"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import { useLanguages } from "@/hooks/use-languages";
import {
  CEFR_LEVELS,
  COURSE_TYPES,
  courseTypeLabel,
  coursesApi,
  type Course,
  type CourseCreate,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

type Errors = Partial<Record<keyof CourseCreate, string>> & { _form?: string };

const EMPTY: CourseCreate = {
  title: "",
  language: 0,
  level: "A1",
  course_type: COURSE_TYPES[0],
  capacity_min: 1,
  capacity_max: 10,
  description: "",
  is_active: true,
};

/** Formulaire création / édition d'un cours (auth JWT). */
export function CourseForm({ initial }: { initial?: Course }) {
  const router = useRouter();
  const isEdit = Boolean(initial);
  const { languages, loading: loadingLangs } = useLanguages();

  const [values, setValues] = useState<CourseCreate>(
    initial
      ? {
          title: initial.title,
          language: initial.language,
          level: initial.level,
          course_type: initial.course_type,
          capacity_min: initial.capacity_min,
          capacity_max: initial.capacity_max,
          description: initial.description,
          is_active: initial.is_active,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  function set<K extends keyof CourseCreate>(key: K, value: CourseCreate[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function validate(): boolean {
    const next: Errors = {};
    if (!values.title.trim()) next.title = "L'intitulé est requis.";
    if (!values.language) next.language = "La langue est requise.";
    if (values.capacity_min < 1) next.capacity_min = "Minimum ≥ 1.";
    if (values.capacity_max < values.capacity_min) {
      next.capacity_max = "La capacité max doit être ≥ à la capacité min.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setErrors({});
    try {
      const saved = isEdit
        ? await coursesApi.update(initial!.id, values)
        : await coursesApi.create(values);
      router.push(`/courses/${saved.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const fieldErrors: Errors = {};
        for (const [key, val] of Object.entries(err.data as Record<string, unknown>)) {
          const msg = Array.isArray(val) ? String(val[0]) : String(val);
          if (key in EMPTY) fieldErrors[key as keyof CourseCreate] = msg;
          else fieldErrors._form = msg;
        }
        setErrors(fieldErrors);
      } else {
        setErrors({
          _form:
            err instanceof ApiError
              ? err.message
              : "Impossible d'enregistrer. Vérifiez votre connexion.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      {errors._form && (
        <p
          role="alert"
          className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {errors._form}
        </p>
      )}

      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Description du cours
        </h2>
        <Field id="title" label="Intitulé" required error={errors.title}>
          <Input
            {...fieldAria("title", errors.title)}
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
          />
        </Field>
        <Field id="description" label="Description" error={errors.description}>
          <Textarea
            {...fieldAria("description", errors.description)}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            rows={4}
          />
        </Field>
      </section>

      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Configuration
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="language" label="Langue" required error={errors.language}>
            <Select
              {...fieldAria("language", errors.language)}
              value={values.language || ""}
              onChange={(e) => set("language", Number(e.target.value))}
              disabled={loadingLangs}
            >
              <option value="">— Choisir —</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="level" label="Niveau CECRL" required error={errors.level}>
            <Select
              {...fieldAria("level", errors.level)}
              value={values.level}
              onChange={(e) =>
                set("level", e.target.value as CourseCreate["level"])
              }
            >
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="course_type" label="Type de cours" error={errors.course_type}>
            <Select
              {...fieldAria("course_type", errors.course_type)}
              value={values.course_type}
              onChange={(e) => set("course_type", e.target.value)}
            >
              {COURSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {courseTypeLabel(t)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="capacity_min"
              label="Capacité min"
              error={errors.capacity_min}
            >
              <Input
                {...fieldAria("capacity_min", errors.capacity_min)}
                type="number"
                min={1}
                value={values.capacity_min}
                onChange={(e) => set("capacity_min", Number(e.target.value))}
              />
            </Field>
            <Field
              id="capacity_max"
              label="Capacité max"
              error={errors.capacity_max}
            >
              <Input
                {...fieldAria("capacity_max", errors.capacity_max)}
                type="number"
                min={1}
                value={values.capacity_max}
                onChange={(e) => set("capacity_max", Number(e.target.value))}
              />
            </Field>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-[hsl(var(--primary))]"
            checked={values.is_active}
            onChange={(e) => set("is_active", e.target.checked)}
          />
          Cours ouvert (actif)
        </label>
      </section>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-5">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={saving}
        >
          Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {isEdit ? "Enregistrer" : "Créer le cours"}
        </Button>
      </div>
    </form>
  );
}
