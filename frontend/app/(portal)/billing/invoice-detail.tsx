"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  BellRing,
  FileText,
  Loader2,
  Receipt,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { ApiError, downloadFile } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import {
  INVOICE_STATUS_META,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  invoicesApi,
  paymentsApi,
  type Invoice,
  type PaymentMethod,
} from "@/lib/resources";

/** Détail d'une facture : lignes, encaissements et actions (§ 3.8). */
export function InvoiceDetail({
  invoiceId,
  currency,
  canManage,
  open,
  onClose,
  onChanged,
}: {
  invoiceId: number;
  currency: string;
  canManage: boolean;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [paying, setPaying] = useState(false);
  const [downloading, setDownloading] = useState<
    "pdf" | "receipt" | "reminder" | null
  >(null);

  const DOC_PATHS = {
    pdf: { seg: "pdf", prefix: "facture" },
    receipt: { seg: "receipt", prefix: "recu" },
    reminder: { seg: "reminder", prefix: "relance" },
  } as const;

  async function downloadDoc(kind: "pdf" | "receipt" | "reminder") {
    if (!invoice) return;
    setDownloading(kind);
    try {
      const { seg, prefix } = DOC_PATHS[kind];
      await downloadFile(
        `/invoices/${invoice.id}/${seg}/`,
        `${prefix}-${invoice.number}.pdf`,
      );
    } catch {
      setError("Le téléchargement du document a échoué.");
    } finally {
      setDownloading(null);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const inv = await invoicesApi.get(invoiceId);
      setInvoice(inv);
      setAmount(String(inv.balance));
    } catch {
      setError("Impossible de charger la facture.");
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function addPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setPaying(true);
    setError(null);
    try {
      await paymentsApi.create({
        invoice: invoice.id,
        amount,
        method,
        received_at: new Date().toISOString().slice(0, 10),
        reference: "",
      });
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Encaissement impossible.");
    } finally {
      setPaying(false);
    }
  }

  async function setStatus(status: Invoice["status"]) {
    if (!invoice) return;
    try {
      await invoicesApi.update(invoice.id, { status });
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Mise à jour impossible.");
    }
  }

  async function remove() {
    if (!invoice) return;
    if (!window.confirm(`Supprimer la facture ${invoice.number} ?`)) return;
    try {
      await invoicesApi.remove(invoice.id);
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Suppression impossible.");
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={invoice ? invoice.number : "Facture"}
      description={invoice?.student_name}
      className="max-w-2xl"
    >
      {loading ? (
        <CardSkeleton />
      ) : error && !invoice ? (
        <ErrorState message={error} onRetry={load} />
      ) : invoice ? (
        <div className="space-y-5">
          {error && (
            <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          {/* Statut + échéance */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={INVOICE_STATUS_META[invoice.status].variant}>
              {INVOICE_STATUS_META[invoice.status].label}
            </Badge>
            <Badge variant={PAYMENT_STATUS_META[invoice.payment_status].variant}>
              {PAYMENT_STATUS_META[invoice.payment_status].label}
            </Badge>
            {invoice.is_overdue && <Badge variant="danger">En retard</Badge>}
            <span className="ml-auto text-sm text-muted-foreground">
              Échéance :{" "}
              <span
                className={
                  invoice.is_overdue
                    ? "font-medium text-danger tabular-nums"
                    : "font-medium text-foreground tabular-nums"
                }
              >
                {formatDate(invoice.due_date)}
              </span>
            </span>
          </div>

          {/* Documents téléchargeables (§ 3.8) */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadDoc("pdf")}
              disabled={downloading !== null}
            >
              {downloading === "pdf" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <FileText aria-hidden="true" />
              )}
              Facture PDF
            </Button>
            {invoice.payments.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadDoc("receipt")}
                disabled={downloading !== null}
              >
                {downloading === "receipt" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Receipt aria-hidden="true" />
                )}
                Reçu
              </Button>
            )}
            {canManage && invoice.is_overdue && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadDoc("reminder")}
                disabled={downloading !== null}
              >
                {downloading === "reminder" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <BellRing className="text-warning" aria-hidden="true" />
                )}
                Relance
              </Button>
            )}
          </div>

          {/* Lignes */}
          <div className="overflow-hidden rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Désignation</TableHead>
                  <TableHead className="text-right">Qté</TableHead>
                  <TableHead className="text-right">P.U.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.lines.map((line, i) => (
                  <TableRow key={line.id ?? i}>
                    <TableCell>{line.label}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(line.quantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(line.unit_price, currency)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(line.line_total, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Totaux */}
          <div className="ml-auto w-full max-w-xs space-y-1.5 rounded-lg border border-border bg-muted/30 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total</span>
              <span className="font-semibold tabular-nums">
                {formatMoney(invoice.total, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Encaissé</span>
              <span className="tabular-nums text-success">
                {formatMoney(invoice.total_paid, currency)}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-1.5">
              <span className="font-semibold">Solde</span>
              <span
                className={
                  Number(invoice.balance) > 0
                    ? "text-base font-bold text-danger tabular-nums"
                    : "text-base font-bold text-success tabular-nums"
                }
              >
                {formatMoney(invoice.balance, currency)}
              </span>
            </div>
          </div>

          {/* Encaissements existants */}
          {invoice.payments.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Encaissements
              </p>
              <ul className="space-y-1.5 text-sm">
                {invoice.payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-full bg-success/10 text-success">
                        <Banknote className="size-3.5" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="tabular-nums">
                          {formatDate(p.received_at)}
                        </span>{" "}
                        · {PAYMENT_METHOD_LABELS[p.method]}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-success">
                      {formatMoney(p.amount, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions de gestion */}
          {canManage && (
            <div className="space-y-4 border-t border-border pt-4">
              {invoice.status !== "cancelled" && Number(invoice.balance) > 0 && (
                <div className="rounded-lg border border-border bg-muted/30 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Enregistrer un encaissement
                  </p>
                  <form
                    onSubmit={addPayment}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <div className="w-32 space-y-1.5">
                      <label htmlFor="pay-amount" className="text-sm font-medium">
                        Montant
                      </label>
                      <Input
                        id="pay-amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </div>
                    <div className="w-40 space-y-1.5">
                      <label htmlFor="pay-method" className="text-sm font-medium">
                        Mode
                      </label>
                      <Select
                        id="pay-method"
                        value={method}
                        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {PAYMENT_METHOD_LABELS[m]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button type="submit" disabled={paying}>
                      {paying ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Banknote aria-hidden="true" />
                      )}
                      Encaisser
                    </Button>
                  </form>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {invoice.status === "draft" && (
                  <Button variant="outline" size="sm" onClick={() => setStatus("sent")}>
                    Marquer émise
                  </Button>
                )}
                {invoice.status !== "cancelled" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStatus("cancelled")}
                  >
                    Annuler la facture
                  </Button>
                )}
                <button
                  type="button"
                  onClick={remove}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <Trash2 className="text-danger" aria-hidden="true" />
                  Supprimer
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Dialog>
  );
}
