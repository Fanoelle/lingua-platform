"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import { useLanguages } from "@/hooks/use-languages";
import {
  teachersApi,
  type Teacher,
  type TeacherCreate,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<keyof TeacherCreate, string>> & { _form?: string };

const EMPTY: TeacherCreate = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  languages: [],
  qualifications: "",
  hourly_rate: "",
  is_active: true,
};

/** Formulaire création / édition d'un enseignant (auth JWT). */
export function TeacherForm({ initial }: { initial?: Teacher }) {
  const router = useRouter();
  const isEdit = Boolean(initial);
  const { languages, loading: loadingLangs } = useLanguages();

  const [values, setValues] = useState<TeacherCreate>(
    initial
      ? {
          first_name: initial.first_name,
          last_name: initial.last_name,
          email: initial.email,
          phone: initial.phone,
          languages: initial.languages,
          qualifications: initial.qualifications,
          hourly_rate: initial.hourly_rate,
          is_active: initial.is_active,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  function set<K extends keyof TeacherCreate>(key: K, value: TeacherCreate[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function toggleLanguage(id: number) {
    setValues((v) => ({
      ...v,
      languages: v.languages.includes(id)
        ? v.languages.filter((x) => x !== id)
        : [...v.languages, id],
    }));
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
    if (values.hourly_rate !== "" && Number(values.hourly_rate) < 0) {
      next.hourly_rate = "Le tarif doit être positif.";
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
      const payload: TeacherCreate = {
        ...values,
        hourly_rate: values.hourly_rate === "" ? 0 : values.hourly_rate,
      };
      const saved = isEdit
        ? await teachersApi.update(initial!.id, payload)
        : await teachersApi.create(payload);
      router.push(`/teachers/${saved.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const fieldErrors: Errors = {};
        for (const [key, val] of Object.entries(err.data as Record<string, unknown>)) {
          const msg = Array.isArray(val) ? String(val[0]) : String(val);
          if (key in EMPTY) fieldErrors[key as keyof TeacherCreate] = msg;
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
          Identité et coordonnées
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
          Compétences et rémunération
        </h2>

        {/* Langues enseignées (M2M) : groupe de cases à cocher accessible. */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Langues enseignées</legend>
          {loadingLangs ? (
            <p className="text-sm text-muted-foreground">
              Chargement des langues…
            </p>
          ) : languages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune langue disponible.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {languages.map((l) => {
                const checked = values.languages.includes(l.id);
                return (
                  <label
                    key={l.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors",
                      checked
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-[hsl(var(--primary))]"
                      checked={checked}
                      onChange={() => toggleLanguage(l.id)}
                    />
                    {l.name}
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        <Field
          id="hourly_rate"
          label="Tarif horaire (€)"
          error={errors.hourly_rate}
          className="sm:max-w-xs"
        >
          <Input
            {...fieldAria("hourly_rate", errors.hourly_rate)}
            type="number"
            min={0}
            step="0.01"
            value={values.hourly_rate}
            onChange={(e) => set("hourly_rate", e.target.value)}
          />
        </Field>

        <Field
          id="qualifications"
          label="Qualifications"
          error={errors.qualifications}
        >
          <Textarea
            {...fieldAria("qualifications", errors.qualifications)}
            value={values.qualifications}
            onChange={(e) => set("qualifications", e.target.value)}
            rows={4}
          />
        </Field>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-4 accent-[hsl(var(--primary))]"
            checked={values.is_active}
            onChange={(e) => set("is_active", e.target.checked)}
          />
          Enseignant actif (disponible)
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
          {isEdit ? "Enregistrer" : "Créer l'enseignant"}
        </Button>
      </div>
    </form>
  );
}
