"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Receipt, Save, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Field, fieldAria } from "@/components/resource/field";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/resource/states";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import {
  TARIFF_MODES,
  TARIFF_MODE_LABELS,
  tariffsApi,
  type Tariff,
  type TariffCreate,
  type TariffMode,
} from "@/lib/resources";

const EMPTY: TariffCreate = {
  name: "",
  mode: "package",
  amount: "0",
  language: null,
  is_active: true,
};

/** Grille tarifaire (§ 3.8) : tarifs par formule. */
export function TariffsPanel({ currency }: { currency: string }) {
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Tariff | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all: Tariff[] = [];
      let page = 1;
      for (;;) {
        const res = await tariffsApi.list({ page });
        all.push(...res.results);
        if (!res.next) break;
        page += 1;
        if (page > 50) break;
      }
      setTariffs(all);
    } catch {
      setError("Impossible de charger les tarifs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(tariff: Tariff) {
    if (!window.confirm(`Supprimer le tarif « ${tariff.name} » ?`)) return;
    try {
      await tariffsApi.remove(tariff.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Définissez vos tarifs par formule : à la séance, au forfait ou par
          abonnement.
        </p>
        {editing === null && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            Nouveau tarif
          </Button>
        )}
      </div>

      {editing !== null && (
        <TariffForm
          initial={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton cols={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : tariffs.length === 0 ? (
          <EmptyState
            title="Aucun tarif"
            description="Créez vos formules tarifaires pour préparer la facturation."
            action={
              editing === null ? (
                <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
                  <Plus aria-hidden="true" />
                  Nouveau tarif
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Intitulé</TableHead>
                <TableHead>Formule</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tariffs.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>
                    <Badge variant="accent">
                      {TARIFF_MODE_LABELS[t.mode]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatMoney(t.amount, currency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={t.is_active ? "success" : "neutral"}>
                      {t.is_active ? "Actif" : "Inactif"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(t)}
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                        aria-label={`Modifier ${t.name}`}
                      >
                        <Pencil aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                        aria-label={`Supprimer ${t.name}`}
                      >
                        <Trash2 className="text-danger" aria-hidden="true" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function TariffForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial?: Tariff;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<TariffCreate>(
    initial
      ? {
          name: initial.name,
          mode: initial.mode,
          amount: String(initial.amount),
          language: initial.language,
          is_active: initial.is_active,
        }
      : EMPTY,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await tariffsApi.update(initial.id, values);
      else await tariffsApi.create(values);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-primary/30 p-5 shadow-md">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Receipt className="size-4" aria-hidden="true" />
          </span>
          {initial ? "Modifier le tarif" : "Nouveau tarif"}
        </h3>
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field id="tariff-name" label="Intitulé" required className="sm:col-span-2">
            <Input
              {...fieldAria("tariff-name")}
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
              required
            />
          </Field>
          <Field id="tariff-amount" label="Montant" required>
            <Input
              {...fieldAria("tariff-amount")}
              type="number"
              min={0}
              step="0.01"
              value={values.amount}
              onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))}
            />
          </Field>
          <Field id="tariff-mode" label="Formule" required>
            <Select
              {...fieldAria("tariff-mode")}
              value={values.mode}
              onChange={(e) =>
                setValues((v) => ({ ...v, mode: e.target.value as TariffMode }))
              }
            >
              {TARIFF_MODES.map((m) => (
                <option key={m} value={m}>
                  {TARIFF_MODE_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="tariff-active" label="État">
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.is_active}
                onChange={(e) =>
                  setValues((v) => ({ ...v, is_active: e.target.checked }))
                }
                className="size-4 rounded border-input"
              />
              Tarif actif
            </label>
          </Field>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Enregistrer
          </Button>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            <X aria-hidden="true" />
            Annuler
          </Button>
        </div>
      </form>
    </Card>
  );
}
