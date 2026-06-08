"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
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
import { PageHeader } from "@/components/resource/page-header";
import { Pagination } from "@/components/resource/pagination";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/resource/states";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useLanguages } from "@/hooks/use-languages";
import {
  fullName,
  teachersApi,
  type Paginated,
  type Teacher,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

/** Pastille d'initiales (dégradé de marque) pour personnaliser une personne. */
function Avatar({ name }: { name: string }) {
  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?";
  return (
    <span
      aria-hidden="true"
      className="bg-brand-gradient flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-sm"
    >
      {initials}
    </span>
  );
}

export default function TeachersListPage() {
  const [data, setData] = useState<Paginated<Teacher> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search);
  const { nameOf } = useLanguages();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teachersApi.list({
        page,
        search: debouncedSearch,
        filters: { is_active: active === "" ? undefined : active },
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Impossible de joindre le serveur.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, active]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, active]);

  const results = data?.results ?? [];
  const hasFilters = Boolean(search || active);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Enseignants"
        description="Gérez le corps enseignant, ses langues et sa disponibilité."
        actions={
          <Link href="/teachers/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            Nouvel enseignant
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-border bg-muted/30 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Filtres
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <label htmlFor="teacher-search" className="text-sm font-medium">
                Rechercher
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="teacher-search"
                  type="search"
                  placeholder="Nom, prénom, e-mail…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="w-48 space-y-1.5">
              <label htmlFor="teacher-active" className="text-sm font-medium">
                Disponibilité
              </label>
              <Select
                id="teacher-active"
                value={active}
                onChange={(e) => setActive(e.target.value)}
              >
                <option value="">Tous</option>
                <option value="true">Actifs</option>
                <option value="false">Inactifs</option>
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton cols={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : results.length === 0 ? (
          <EmptyState
            title={hasFilters ? "Aucun enseignant trouvé" : "Aucun enseignant"}
            description={
              hasFilters
                ? "Aucun enseignant ne correspond à votre recherche."
                : "Commencez par créer un premier enseignant."
            }
            action={
              !hasFilters ? (
                <Link
                  href="/teachers/new"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Plus aria-hidden="true" />
                  Nouvel enseignant
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Enseignant</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Langues</TableHead>
                  <TableHead>Tarif horaire</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((t) => (
                  <TableRow
                    key={t.id}
                    className="group cursor-pointer transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="font-medium">
                      <Link
                        href={`/teachers/${t.id}`}
                        className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        <Avatar name={fullName(t)} />
                        <span className="group-hover:text-primary">
                          {fullName(t)}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {t.email || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {t.languages.length === 0 ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          t.languages.map((lid) => (
                            <Badge key={lid} variant="neutral">
                              {nameOf(lid)}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {t.hourly_rate ? `${t.hourly_rate} €/h` : "—"}
                    </TableCell>
                    <TableCell>
                      {t.is_active ? (
                        <Badge variant="success">Actif</Badge>
                      ) : (
                        <Badge variant="neutral">Inactif</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={page}
              count={data?.count ?? 0}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
