"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/resource/states";
import { formatMoney, formatNumber } from "@/lib/format";
import {
  statsApi,
  teacherHoursCsvPath,
  type TeacherHoursRow,
} from "@/lib/resources";
import { downloadFile } from "@/lib/api";

/** Premier et dernier jour du mois courant (bornes par défaut du relevé). */
function monthBounds(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

/** Relevé d'heures des enseignants (§ 3.8) — base de la rémunération. */
export function TeacherHoursPanel({ currency }: { currency: string }) {
  const bounds = monthBounds();
  const [from, setFrom] = useState(bounds.from);
  const [to, setTo] = useState(bounds.to);
  const [rows, setRows] = useState<TeacherHoursRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await statsApi.teacherHours(from, to));
    } catch {
      setError("Impossible de charger le relevé d'heures.");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalHours = rows.reduce((s, r) => s + r.total_hours, 0);
  const totalAmount = rows.reduce((s, r) => s + Number(r.amount), 0);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
        <div className="space-y-1.5">
          <label htmlFor="th-from" className="text-sm font-medium">
            Du
          </label>
          <Input
            id="th-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="th-to" className="text-sm font-medium">
            Au
          </label>
          <Input
            id="th-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <div className="ml-auto flex items-center gap-3">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            Séances non annulées de la période
          </p>
          <Button
            variant="outline"
            disabled={rows.length === 0}
            onClick={() =>
              downloadFile(teacherHoursCsvPath(from, to), "releve-heures.csv")
            }
          >
            <Download aria-hidden="true" />
            Exporter CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton cols={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Aucune heure sur la période"
          description="Aucune séance assurée par un enseignant n'est planifiée sur cet intervalle."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Enseignant</TableHead>
              <TableHead className="text-right">Séances</TableHead>
              <TableHead className="text-right">Heures</TableHead>
              <TableHead className="text-right">Taux horaire</TableHead>
              <TableHead className="text-right">Rémunération</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.teacher_id}>
                <TableCell className="font-medium">{r.teacher}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.sessions_count}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(r.total_hours)} h
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(r.hourly_rate, currency)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatMoney(r.amount, currency)}
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-muted/40">
              <TableCell className="font-semibold">Total</TableCell>
              <TableCell />
              <TableCell className="text-right font-semibold tabular-nums">
                {formatNumber(totalHours)} h
              </TableCell>
              <TableCell />
              <TableCell className="text-right font-bold tabular-nums">
                {formatMoney(totalAmount, currency)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
