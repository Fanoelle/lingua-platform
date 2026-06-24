"use client";

import { useCallback, useEffect, useState } from "react";
import { Languages as LanguagesIcon, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Field, fieldAria } from "@/components/resource/field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  languagesApi,
  type Language,
  type LanguageCreate,
  type Paginated,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

export default function LanguagesPage() {
  const [data, setData] = useState<Paginated<Language> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  // Formulaire de création inline (référentiel court : édition légère).
  const [form, setForm] = useState<LanguageCreate>({
    name: "",
    code: "",
    is_active: true,
  });
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof LanguageCreate, string>> & { _form?: string }
  >({});
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await languagesApi.list({ page, search: debouncedSearch }));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Impossible de joindre le serveur.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof formErrors = {};
    if (!form.name.trim()) errs.name = "Le nom est requis.";
    if (!form.code.trim()) errs.code = "Le code est requis.";
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      await languagesApi.create(form);
      setForm({ name: "", code: "", is_active: true });
      setFormErrors({});
      setPage(1);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const fe: typeof formErrors = {};
        for (const [key, val] of Object.entries(err.data as Record<string, unknown>)) {
          const msg = Array.isArray(val) ? String(val[0]) : String(val);
          if (key === "name" || key === "code") fe[key] = msg;
          else fe._form = msg;
        }
        setFormErrors(fe);
      } else {
        setFormErrors({
          _form:
            err instanceof ApiError
              ? err.message
              : "Impossible d'enregistrer. Vérifiez votre connexion.",
        });
      }
    } finally {
      setCreating(false);
    }
  }

  const results = data?.results ?? [];

  return (
    <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-border/60 bg-background/90 p-4 shadow-sm backdrop-blur md:p-6 lg:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.12),transparent_34%),radial-gradient(circle_at_top_right,hsl(var(--accent)/0.10),transparent_28%),linear-gradient(180deg,hsl(var(--muted)/0.35),transparent_30%)]"
      />

      <PageHeader
        title="Langues"
        description="Référentiel des langues proposées par l'institut."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Liste */}
        <Card className="overflow-hidden border-border/70 bg-card/90 shadow-sm backdrop-blur lg:col-span-2">
          <div className="border-b border-border/70 bg-muted/40 p-4">
            <label htmlFor="lang-search" className="sr-only">
              Rechercher une langue
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="lang-search"
                type="search"
                placeholder="Rechercher une langue…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-background/95"
              />
            </div>
          </div>

          {loading ? (
            <TableSkeleton cols={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : results.length === 0 ? (
            <EmptyState
              title={search ? "Aucune langue trouvée" : "Aucune langue"}
              description={
                search
                  ? "Aucune langue ne correspond à votre recherche."
                  : "Ajoutez une première langue via le formulaire."
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/35 hover:bg-muted/35">
                    <TableHead>Langue</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((l) => (
                    <TableRow key={l.id} className="transition-colors hover:bg-muted/35">
                      <TableCell className="font-medium">{l.name}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center rounded-md border border-border bg-background px-2 py-0.5 font-mono text-xs uppercase tracking-wide text-muted-foreground shadow-sm">
                          {l.code}
                        </span>
                      </TableCell>
                      <TableCell>
                        {l.is_active ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="neutral">Inactive</Badge>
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

        {/* Création */}
        <Card className="self-start border-border/70 bg-card/90 shadow-sm backdrop-blur">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10"
              >
                <LanguagesIcon className="size-4" />
              </span>
              <div>
                <CardTitle className="text-base">Ajouter une langue</CardTitle>
                <CardDescription>Référentiel de l&apos;institut.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              {formErrors._form && (
                <p
                  role="alert"
                  className="rounded-md border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger"
                >
                  {formErrors._form}
                </p>
              )}
              <Field id="name" label="Nom" required error={formErrors.name}>
                <Input
                  {...fieldAria("name", formErrors.name)}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Français"
                />
              </Field>
              <Field
                id="code"
                label="Code"
                required
                error={formErrors.code}
                hint="Code ISO court (ex. FR, EN, ES)."
              >
                <Input
                  {...fieldAria("code", formErrors.code, "Code ISO court (ex. FR, EN, ES).")}
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="FR"
                />
              </Field>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-4 accent-[hsl(var(--primary))]"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, is_active: e.target.checked }))
                  }
                />
                Langue active
              </label>
              <Button type="submit" className="w-full" disabled={creating}>
                {creating ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                )}
                Ajouter
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
