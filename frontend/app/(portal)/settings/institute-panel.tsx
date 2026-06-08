"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Check, Loader2, Receipt, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Field, fieldAria } from "@/components/resource/field";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { ApiError } from "@/lib/api";
import { instituteApi, type InstituteSettings } from "@/lib/resources";

/**
 * Réglages globaux de l'institut (objet unique). Identité, devise et valeurs
 * par défaut de facturation / alertes. Modifiable par l'administrateur ;
 * un refus 403 est affiché clairement aux autres profils.
 */
export function InstitutePanel({
  onCurrencyChange,
}: {
  onCurrencyChange?: (currency: string) => void;
}) {
  const [values, setValues] = useState<InstituteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setValues(await instituteApi.get());
    } catch {
      setError("Impossible de charger les paramètres.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function set<K extends keyof InstituteSettings>(
    key: K,
    value: InstituteSettings[K],
  ) {
    setValues((v) => (v ? { ...v, [key]: value } : v));
    setSaved(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await instituteApi.update({
        name: values.name,
        legal_name: values.legal_name,
        address: values.address,
        email: values.email,
        phone: values.phone,
        currency: values.currency,
        invoice_prefix: values.invoice_prefix,
        payment_terms_days: values.payment_terms_days,
        absence_threshold: values.absence_threshold,
      });
      setValues(updated);
      onCurrencyChange?.(updated.currency);
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError(
          "Seul un administrateur peut modifier les paramètres de l'institut.",
        );
      } else {
        setError(
          err instanceof ApiError ? err.message : "Enregistrement impossible.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card className="p-6">
        <CardSkeleton />
      </Card>
    );
  }
  if (error && !values) {
    return (
      <Card>
        <ErrorState message={error} onRetry={load} />
      </Card>
    );
  }
  if (!values) return null;

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="space-y-6" noValidate>
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <section className="space-y-4">
          <h3 className="flex items-center gap-2 border-b border-border pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Building2 className="size-4" aria-hidden="true" />
            Identité
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="inst-name" label="Nom de l'institut" required>
              <Input
                {...fieldAria("inst-name")}
                value={values.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
            <Field id="inst-legal" label="Raison sociale">
              <Input
                {...fieldAria("inst-legal")}
                value={values.legal_name}
                onChange={(e) => set("legal_name", e.target.value)}
              />
            </Field>
            <Field id="inst-email" label="E-mail de contact">
              <Input
                {...fieldAria("inst-email")}
                type="email"
                value={values.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field id="inst-phone" label="Téléphone">
              <Input
                {...fieldAria("inst-phone")}
                type="tel"
                value={values.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
          </div>
          <Field id="inst-address" label="Adresse">
            <Textarea
              {...fieldAria("inst-address")}
              value={values.address}
              onChange={(e) => set("address", e.target.value)}
              rows={2}
            />
          </Field>
        </section>

        <section className="space-y-4">
          <h3 className="flex items-center gap-2 border-b border-border pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Receipt className="size-4" aria-hidden="true" />
            Facturation &amp; alertes
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field id="inst-currency" label="Devise (ISO)" hint="EUR, CHF, MAD…">
              <Input
                {...fieldAria("inst-currency", undefined, "inst-currency-hint")}
                value={values.currency}
                maxLength={3}
                onChange={(e) => set("currency", e.target.value.toUpperCase())}
              />
            </Field>
            <Field id="inst-prefix" label="Préfixe factures">
              <Input
                {...fieldAria("inst-prefix")}
                value={values.invoice_prefix}
                onChange={(e) => set("invoice_prefix", e.target.value)}
              />
            </Field>
            <Field id="inst-terms" label="Délai paiement (j)">
              <Input
                {...fieldAria("inst-terms")}
                type="number"
                min={0}
                value={values.payment_terms_days}
                onChange={(e) =>
                  set("payment_terms_days", Number(e.target.value))
                }
              />
            </Field>
            <Field
              id="inst-threshold"
              label="Seuil d'absences"
              hint="Déclenche une alerte"
            >
              <Input
                {...fieldAria("inst-threshold", undefined, "inst-threshold-hint")}
                type="number"
                min={1}
                value={values.absence_threshold}
                onChange={(e) =>
                  set("absence_threshold", Number(e.target.value))
                }
              />
            </Field>
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Enregistrer les paramètres
          </Button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-sm text-success">
              <Check className="size-4" aria-hidden="true" />
              Enregistré
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
