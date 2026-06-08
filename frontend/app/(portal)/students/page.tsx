"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
import {
  CEFR_LEVELS,
  CEFR_LEVEL_META,
  STUDENT_STATUSES,
  STUDENT_STATUS_META,
  fullName,
  studentsApi,
  type Paginated,
  type Student,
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

function StudentsListInner() {
  const searchParams = useSearchParams();

  const [data, setData] = useState<Paginated<Student> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Contrat recherche : l'état initial est repris du paramètre d'URL « search ».
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [status, setStatus] = useState("");
  const [level, setLevel] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentsApi.list({
        page,
        search: debouncedSearch,
        filters: { status, current_level: level },
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Impossible de joindre le serveur.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, level]);

  useEffect(() => {
    void load();
  }, [load]);

  // Tout changement de filtre/recherche ramène à la première page.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, level]);

  const results = data?.results ?? [];
  const hasFilters = Boolean(search || status || level);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Apprenants"
        description="Gérez les apprenants de l'institut, leur niveau et leur statut."
        actions={
          <Link href="/students/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            Nouvel apprenant
          </Link>
        }
      />

      <Card className="overflow-hidden">
        {/* Barre de recherche + filtres */}
        <div className="border-b border-border bg-muted/30 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Filtres
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <label htmlFor="student-search" className="text-sm font-medium">
                Rechercher
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="student-search"
                  type="search"
                  placeholder="Nom, prénom, e-mail…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="w-44 space-y-1.5">
              <label htmlFor="student-status" className="text-sm font-medium">
                Statut
              </label>
              <Select
                id="student-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Tous les statuts</option>
                {STUDENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STUDENT_STATUS_META[s].label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36 space-y-1.5">
              <label htmlFor="student-level" className="text-sm font-medium">
                Niveau
              </label>
              <Select
                id="student-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="">Tous niveaux</option>
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {/* Contenu : chargement / erreur / vide / tableau */}
        {loading ? (
          <TableSkeleton cols={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : results.length === 0 ? (
          <EmptyState
            title={hasFilters ? "Aucun apprenant trouvé" : "Aucun apprenant"}
            description={
              hasFilters
                ? "Aucun apprenant ne correspond à votre recherche."
                : "Commencez par créer un premier apprenant."
            }
            action={
              !hasFilters ? (
                <Link
                  href="/students/new"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Plus aria-hidden="true" />
                  Nouvel apprenant
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Apprenant</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Langue maternelle</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((s) => {
                  const statusMeta = STUDENT_STATUS_META[s.status];
                  return (
                    <TableRow
                      key={s.id}
                      className="group cursor-pointer transition-colors hover:bg-muted/40"
                    >
                      <TableCell className="font-medium">
                        <Link
                          href={`/students/${s.id}`}
                          className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          <Avatar name={fullName(s)} />
                          <span className="group-hover:text-primary">
                            {fullName(s)}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {s.email || "—"}
                      </TableCell>
                      <TableCell>{s.native_language || "—"}</TableCell>
                      <TableCell>
                        {s.current_level ? (
                          <Badge
                            variant={CEFR_LEVEL_META[s.current_level].variant}
                          >
                            {s.current_level}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusMeta.variant}>
                          {statusMeta.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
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

export default function StudentsListPage() {
  // <Suspense> requis : useSearchParams() suspend le pré-rendu statique.
  return (
    <Suspense fallback={null}>
      <StudentsListInner />
    </Suspense>
  );
}
