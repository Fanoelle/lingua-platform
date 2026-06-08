"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog } from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/resource/field";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  INVOICE_STATUSES,
  INVOICE_STATUS_META,
  fullName,
  invoicesApi,
  studentsApi,
  type InvoiceCreate,
  type InvoiceLine,
  type InvoiceStatus,
  type Student,
} from "@/lib/resources";

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const EMPTY_LINE: InvoiceLine = { label: "", quantity: "1", unit_price: "0" };

/** Création d'une facture : apprenant, échéance, lignes (§ 3.8). */
export function InvoiceForm({
  open,
  currency,
  onClose,
  onSaved,
}: {
  open: boolean;
  currency: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [student, setStudent] = useState<Student | null>(null);
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState<Student[]>([]);
  const [dueDate, setDueDate] = useState(addDaysISO(30));
  const [status, setStatus] = useState<InvoiceStatus>("sent");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InvoiceLine[]>([{ ...EMPTY_LINE }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    if (open) {
      setStudent(null);
      setSearch("");
      setMatches([]);
      setDueDate(addDaysISO(30));
      setStatus("sent");
      setNotes("");
      setLines([{ ...EMPTY_LINE }]);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || student) return;
    void studentsApi
      .list({ search: debouncedSearch })
      .then((res) => setMatches(res.results))
      .catch(() => setMatches([]));
  }, [debouncedSearch, open, student]);

  const total = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + Number(l.quantity || 0) * Number(l.unit_price || 0),
        0,
      ),
    [lines],
  );

  function setLine(idx: number, patch: Partial<InvoiceLine>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!student) {
      setError("Sélectionnez un apprenant.");
      return;
    }
    const validLines = lines.filter((l) => l.label.trim());
    if (validLines.length === 0) {
      setError("Ajoutez au moins une ligne de facturation.");
      return;
    }
    setSaving(true);
    setError(null);
    const payload: InvoiceCreate = {
      student: student.id,
      due_date: dueDate,
      status,
      notes,
      lines: validLines,
    };
    try {
      await invoicesApi.create(payload);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Création impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nouvelle facture"
      description="Sélectionnez l'apprenant et détaillez les lignes."
      className="max-w-2xl"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        {/* Sélection de l'apprenant */}
        <Field id="inv-student" label="Apprenant" required>
          {student ? (
            <div className="flex items-center justify-between rounded-md border border-input bg-muted/40 px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {fullName(student).charAt(0).toUpperCase()}
                </span>
                <span className="font-medium">{fullName(student)}</span>
              </span>
              <button
                type="button"
                className="rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                onClick={() => setStudent(null)}
              >
                Changer
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Input
                {...fieldAria("inv-student")}
                placeholder="Rechercher un apprenant…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {matches.length > 0 && (
                <ul className="max-h-44 divide-y divide-border overflow-y-auto rounded-md border border-border shadow-sm">
                  {matches.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setStudent(s)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <span className="font-medium">{fullName(s)}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {s.email}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="inv-due" label="Échéance" required>
            <Input
              {...fieldAria("inv-due")}
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
          <Field id="inv-status" label="Statut">
            <Select
              {...fieldAria("inv-status")}
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
            >
              {INVOICE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {INVOICE_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Lignes de facturation */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Lignes de facturation</span>
            <button
              type="button"
              onClick={() => setLines((p) => [...p, { ...EMPTY_LINE }])}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Plus aria-hidden="true" />
              Ajouter une ligne
            </button>
          </div>
          {/* En-têtes visibles des colonnes (alignées sur les champs). */}
          <div className="flex items-end gap-2 rounded-md bg-muted/40 px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <span className="flex-1">Désignation</span>
            <span className="w-20 text-center">Quantité</span>
            <span className="w-28 text-center">Prix unitaire</span>
            <span className="w-10" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            {lines.map((line, idx) => (
              <div key={idx} className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="sr-only" htmlFor={`line-label-${idx}`}>
                    Désignation
                  </label>
                  <Input
                    id={`line-label-${idx}`}
                    placeholder="Désignation"
                    value={line.label}
                    onChange={(e) => setLine(idx, { label: e.target.value })}
                  />
                </div>
                <div className="w-20">
                  <label className="sr-only" htmlFor={`line-qty-${idx}`}>
                    Quantité
                  </label>
                  <Input
                    id={`line-qty-${idx}`}
                    type="number"
                    min={0}
                    step="0.5"
                    value={line.quantity}
                    onChange={(e) => setLine(idx, { quantity: e.target.value })}
                  />
                </div>
                <div className="w-28">
                  <label className="sr-only" htmlFor={`line-price-${idx}`}>
                    Prix unitaire
                  </label>
                  <Input
                    id={`line-price-${idx}`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.unit_price}
                    onChange={(e) => setLine(idx, { unit_price: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                  className={buttonVariants({ variant: "ghost", size: "icon" })}
                  aria-label={`Supprimer la ligne ${idx + 1}`}
                  disabled={lines.length === 1}
                >
                  <Trash2 className="text-danger" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-baseline justify-end gap-2 border-t border-border pt-2.5">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-lg font-bold tabular-nums">
              {formatMoney(total, currency)}
            </span>
          </div>
        </div>

        <Field id="inv-notes" label="Remarques">
          <Textarea
            {...fieldAria("inv-notes")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </Field>

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Créer la facture
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
