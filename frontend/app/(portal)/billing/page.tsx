"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Download,
  FileText,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/resource/page-header";
import { Pagination } from "@/components/resource/pagination";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/resource/states";
import { useAuth } from "@/hooks/use-auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatDate, formatMoney } from "@/lib/format";
import {
  INVOICE_STATUSES,
  INVOICE_STATUS_META,
  PAYMENT_STATUS_META,
  instituteApi,
  invoicesApi,
  invoicesCsvPath,
  statsApi,
  type DashboardStats,
  type Invoice,
  type Paginated,
} from "@/lib/resources";
import { downloadFile } from "@/lib/api";
import { InvoiceForm } from "./invoice-form";
import { InvoiceDetail } from "./invoice-detail";
import { TeacherHoursPanel } from "./teacher-hours-panel";

export default function BillingPage() {
  const { role } = useAuth();
  const canManage = role === "admin" || role === "staff";

  const [tab, setTab] = useState("invoices");
  const [currency, setCurrency] = useState("EUR");

  useEffect(() => {
    const loadCurrency = () =>
      void instituteApi
        .get()
        .then((s) => setCurrency(s.currency || "EUR"))
        .catch(() => {});
    loadCurrency();
    // Recharge la devise si les paramètres ont pu changer (ex. après opération).
    window.addEventListener("billing:refresh", loadCurrency);
    return () => window.removeEventListener("billing:refresh", loadCurrency);
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Facturation"
        description="Suivez les factures, les encaissements et les relevés d'heures."
        actions={
          canManage && tab === "invoices" ? (
            <NewInvoiceButton currency={currency} />
          ) : undefined
        }
      />

      <Tabs
        items={[
          { value: "invoices", label: "Factures", icon: FileText },
          { value: "hours", label: "Relevés d'heures", icon: Clock },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div className="animate-fade-in">
        {tab === "invoices" ? (
          <InvoicesPanel currency={currency} canManage={canManage} />
        ) : (
          <TeacherHoursPanel currency={currency} />
        )}
      </div>
    </div>
  );
}

/** Bouton + dialogue de création de facture (état local). */
function NewInvoiceButton({ currency }: { currency: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        Nouvelle facture
      </Button>
      <InvoiceForm
        open={open}
        currency={currency}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          // Recharge la liste via un évènement global simple.
          window.dispatchEvent(new CustomEvent("billing:refresh"));
        }}
      />
    </>
  );
}

function InvoicesPanel({
  currency,
  canManage,
}: {
  currency: string;
  canManage: boolean;
}) {
  const [data, setData] = useState<Paginated<Invoice> | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);

  const debouncedSearch = useDebouncedValue(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await invoicesApi.list({
        page,
        search: debouncedSearch,
        filters: { status, overdue: overdueOnly ? 1 : undefined },
      });
      setData(res);
    } catch {
      setError("Impossible de charger les factures.");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, overdueOnly]);

  const loadStats = useCallback(() => {
    void statsApi
      .dashboard()
      .then(setStats)
      .catch(() => {});
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    loadStats();
  }, [loadStats]);
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, overdueOnly]);

  // Rafraîchissement déclenché après création (cf. NewInvoiceButton).
  useEffect(() => {
    const handler = () => {
      void load();
      loadStats();
    };
    window.addEventListener("billing:refresh", handler);
    return () => window.removeEventListener("billing:refresh", handler);
  }, [load, loadStats]);

  const results = data?.results ?? [];
  const hasFilters = Boolean(search || status || overdueOnly);

  return (
    <div className="space-y-5">
      {/* Synthèse financière */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={Wallet}
          label="Revenus du mois"
          value={formatMoney(stats?.revenue_month ?? 0, currency)}
          tone="success"
        />
        <SummaryCard
          icon={AlertTriangle}
          label="Impayés"
          value={formatMoney(stats?.unpaid_total ?? 0, currency)}
          tone="danger"
        />
        <SummaryCard
          icon={Clock}
          label="Factures en retard"
          value={String(stats?.overdue_count ?? 0)}
          tone="warning"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <div className="min-w-56 flex-1 space-y-1.5">
            <label htmlFor="inv-search" className="text-sm font-medium">
              Rechercher
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="inv-search"
                type="search"
                placeholder="Numéro, nom de l'apprenant…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="w-48 space-y-1.5">
            <label htmlFor="inv-status-filter" className="text-sm font-medium">
              Statut
            </label>
            <Select
              id="inv-status-filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Tous les statuts</option>
              {INVOICE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {INVOICE_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </div>
          <label className="flex h-10 items-center gap-2 self-end whitespace-nowrap rounded-lg border border-input px-3 text-sm">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
              className="size-4 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
            />
            En retard uniquement
          </label>
          {canManage && (
            <Button
              variant="outline"
              onClick={() =>
                downloadFile(
                  invoicesCsvPath({
                    ...(status ? { status } : {}),
                    ...(overdueOnly ? { overdue: 1 } : {}),
                  }),
                  "factures.csv",
                )
              }
            >
              <Download aria-hidden="true" />
              Exporter CSV
            </Button>
          )}
        </div>

        {loading ? (
          <TableSkeleton cols={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : results.length === 0 ? (
          <EmptyState
            title={hasFilters ? "Aucune facture trouvée" : "Aucune facture"}
            description={
              hasFilters
                ? "Aucune facture ne correspond à votre recherche."
                : "Les factures émises apparaîtront ici."
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Numéro</TableHead>
                  <TableHead>Apprenant</TableHead>
                  <TableHead>Échéance</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Solde</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((inv) => (
                  <TableRow
                    key={inv.id}
                    className="cursor-pointer"
                    onClick={() => setSelected(inv.id)}
                  >
                    <TableCell className="font-medium tabular-nums">
                      {inv.number}
                    </TableCell>
                    <TableCell>{inv.student_name}</TableCell>
                    <TableCell
                      className={
                        inv.is_overdue
                          ? "font-medium text-danger tabular-nums"
                          : "tabular-nums"
                      }
                    >
                      {formatDate(inv.due_date)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(inv.total, currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(inv.balance, currency)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={INVOICE_STATUS_META[inv.status].variant}>
                          {INVOICE_STATUS_META[inv.status].label}
                        </Badge>
                        {inv.is_overdue && <Badge variant="danger">Retard</Badge>}
                        {!inv.is_overdue && inv.payment_status !== "paid" && inv.status === "sent" && (
                          <Badge variant={PAYMENT_STATUS_META[inv.payment_status].variant}>
                            {PAYMENT_STATUS_META[inv.payment_status].label}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={page} count={data?.count ?? 0} onPageChange={setPage} />
          </>
        )}
      </Card>

      {selected !== null && (
        <InvoiceDetail
          invoiceId={selected}
          currency={currency}
          canManage={canManage}
          open
          onClose={() => setSelected(null)}
          onChanged={() => {
            void load();
            loadStats();
          }}
        />
      )}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  tone: "success" | "danger" | "warning";
}) {
  const chip = {
    success: "bg-success/10 text-success",
    danger: "bg-danger/10 text-danger",
    warning: "bg-warning/15 text-warning",
  }[tone];
  return (
    <Card className="flex items-center gap-3.5 p-4 transition-shadow duration-200 hover:shadow-md">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${chip}`}
      >
        <Icon className="size-5" aria-hidden={true} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 truncate text-2xl font-bold tracking-tight tabular-nums">
          {value}
        </p>
      </div>
    </Card>
  );
}
