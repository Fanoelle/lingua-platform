"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import {
  CEFR_LEVELS,
  STUDENT_STATUSES,
  STUDENT_STATUS_META,
  studentsApi,
  type Student,
  type StudentCreate,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

type Errors = Partial<Record<keyof StudentCreate, string>> & { _form?: string };

const EMPTY: StudentCreate = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  native_language: "",
  birth_date: null,
  current_level: null,
  status: "prospect",
  goals: "",
};

/**
 * Formulaire création / édition d'un apprenant.
 * Poste sur l'API via le client JWT. Validation basique côté client + remontée
 * des erreurs de champ renvoyées par DRF (objet `{ champ: [messages] }`).
 */
export function StudentForm({ initial }: { initial?: Student }) {
  const router = useRouter();
  const isEdit = Boolean(initial);

  const [values, setValues] = useState<StudentCreate>(
    initial ? { ...initial } : EMPTY,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  function set<K extends keyof StudentCreate>(key: K, value: StudentCreate[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function validate(): boolean {
    const next: Errors = {};
    if (!values.first_name.trim()) next.first_name = "Le prénom est requis.";
    if (!values.last_name.trim()) next.last_name = "Le nom est requis.";
    if (!values.email.trim()) {
      next.email = "L'e-mail est requis.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      next.email = "Format d'e-mail invalide.";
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
        ? await studentsApi.update(initial!.id, values)
        : await studentsApi.create(values);
      router.push(`/students/${saved.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        // DRF renvoie { champ: ["message", …] } pour les erreurs de validation.
        const fieldErrors: Errors = {};
        for (const [key, val] of Object.entries(err.data as Record<string, unknown>)) {
          const msg = Array.isArray(val) ? String(val[0]) : String(val);
          if (key in EMPTY) fieldErrors[key as keyof StudentCreate] = msg;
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
          Identité
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="first_name" label="Prénom" required error={errors.first_name}>
            <Input
              {...fieldAria("first_name", errors.first_name)}
              value={values.first_name}
              onChange={(e) => set("first_name", e.target.value)}
              autoComplete="given-name"
            />
          </Field>
          <Field id="last_name" label="Nom" required error={errors.last_name}>
            <Input
              {...fieldAria("last_name", errors.last_name)}
              value={values.last_name}
              onChange={(e) => set("last_name", e.target.value)}
              autoComplete="family-name"
            />
          </Field>
          <Field
            id="birth_date"
            label="Date de naissance"
            error={errors.birth_date}
          >
            <Input
              {...fieldAria("birth_date", errors.birth_date)}
              type="date"
              value={values.birth_date ?? ""}
              onChange={(e) => set("birth_date", e.target.value || null)}
              autoComplete="bday"
            />
          </Field>
          <Field
            id="native_language"
            label="Langue maternelle"
            error={errors.native_language}
          >
            <Input
              {...fieldAria("native_language", errors.native_language)}
              value={values.native_language}
              onChange={(e) => set("native_language", e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Coordonnées
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="email" label="E-mail" required error={errors.email}>
            <Input
              {...fieldAria("email", errors.email)}
              type="email"
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
              autoComplete="email"
            />
          </Field>
          <Field id="phone" label="Téléphone" error={errors.phone}>
            <Input
              {...fieldAria("phone", errors.phone)}
              type="tel"
              value={values.phone}
              onChange={(e) => set("phone", e.target.value)}
              autoComplete="tel"
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Suivi pédagogique
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="current_level"
            label="Niveau CECRL"
            error={errors.current_level}
          >
            <Select
              {...fieldAria("current_level", errors.current_level)}
              value={values.current_level ?? ""}
              onChange={(e) =>
                set(
                  "current_level",
                  (e.target.value || null) as StudentCreate["current_level"],
                )
              }
            >
              <option value="">Non évalué</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="status" label="Statut" required error={errors.status}>
            <Select
              {...fieldAria("status", errors.status)}
              value={values.status}
              onChange={(e) =>
                set("status", e.target.value as StudentCreate["status"])
              }
            >
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STUDENT_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field id="goals" label="Objectifs" error={errors.goals}>
          <Textarea
            {...fieldAria("goals", errors.goals)}
            value={values.goals}
            onChange={(e) => set("goals", e.target.value)}
            rows={4}
          />
        </Field>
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
          {isEdit ? "Enregistrer" : "Créer l'apprenant"}
        </Button>
      </div>
    </form>
  );
}
