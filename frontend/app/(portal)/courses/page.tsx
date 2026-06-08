"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Plus, Search, SlidersHorizontal } from "lucide-react";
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
  CEFR_LEVELS,
  CEFR_LEVEL_META,
  courseTypeLabel,
  coursesApi,
  type Course,
  type Paginated,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

export default function CoursesListPage() {
  const [data, setData] = useState<Paginated<Course> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [language, setLanguage] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search);
  const { languages, nameOf } = useLanguages();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coursesApi.list({
        page,
        search: debouncedSearch,
        filters: { level, language },
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Impossible de joindre le serveur.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, level, language]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, level, language]);

  const results = data?.results ?? [];
  const hasFilters = Boolean(search || level || language);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Cours"
        description="Catalogue des cours : langue, niveau, type et capacité."
        actions={
          <Link href="/courses/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            Nouveau cours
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
              <label htmlFor="course-search" className="text-sm font-medium">
                Rechercher
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="course-search"
                  type="search"
                  placeholder="Intitulé du cours…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="w-44 space-y-1.5">
              <label htmlFor="course-language" className="text-sm font-medium">
                Langue
              </label>
              <Select
                id="course-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="">Toutes langues</option>
                {languages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36 space-y-1.5">
              <label htmlFor="course-level" className="text-sm font-medium">
                Niveau
              </label>
              <Select
                id="course-level"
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

        {loading ? (
          <TableSkeleton cols={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : results.length === 0 ? (
          <EmptyState
            title={hasFilters ? "Aucun cours trouvé" : "Aucun cours"}
            description={
              hasFilters
                ? "Aucun cours ne correspond à votre recherche."
                : "Commencez par créer un premier cours."
            }
            action={
              !hasFilters ? (
                <Link
                  href="/courses/new"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Plus aria-hidden="true" />
                  Nouveau cours
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Intitulé</TableHead>
                  <TableHead>Langue</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Capacité</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((c) => (
                  <TableRow
                    key={c.id}
                    className="group cursor-pointer transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="font-medium">
                      <Link
                        href={`/courses/${c.id}`}
                        className="flex items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                        >
                          <BookOpen className="size-4" />
                        </span>
                        <span className="group-hover:text-primary">
                          {c.title}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>{nameOf(c.language)}</TableCell>
                    <TableCell>
                      <Badge variant={CEFR_LEVEL_META[c.level].variant}>
                        {c.level}
                      </Badge>
                    </TableCell>
                    <TableCell>{courseTypeLabel(c.course_type)}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {c.capacity_min}–{c.capacity_max}
                    </TableCell>
                    <TableCell>
                      {c.is_active ? (
                        <Badge variant="success">Ouvert</Badge>
                      ) : (
                        <Badge variant="neutral">Fermé</Badge>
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
