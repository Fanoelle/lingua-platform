"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { PageHeader } from "@/components/resource/page-header";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { useLanguages } from "@/hooks/use-languages";
import { fullName, teachersApi, type Teacher } from "@/lib/resources";
import { ApiError } from "@/lib/api";

/** Pastille d'initiales (dégradé de marque) reprise de la liste. */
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
      className="bg-brand-gradient flex size-12 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white shadow-sm"
    >
      {initials}
    </span>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

export default function TeacherDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const { nameOf } = useLanguages();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      setTeacher(await teachersApi.get(id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true);
      else
        setError(
          err instanceof ApiError ? err.message : "Impossible de joindre le serveur.",
        );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete() {
    if (!teacher) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await teachersApi.remove(teacher.id);
      router.push("/teachers");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Suppression impossible.",
      );
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card>
          <CardContent className="pt-6">
            <CardSkeleton />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Enseignant introuvable"
          backHref="/teachers"
          backLabel="Retour aux enseignants"
        />
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Cet enseignant n&apos;existe pas ou a été supprimé.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !teacher) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card>
          <ErrorState message={error ?? undefined} onRetry={load} />
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={fullName(teacher)}
        backHref="/teachers"
        backLabel="Retour aux enseignants"
        actions={
          <>
            <Link
              href={`/teachers/${teacher.id}/edit`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Pencil aria-hidden="true" />
              Modifier
            </Link>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              <Trash2 aria-hidden="true" />
              Supprimer
            </Button>
          </>
        }
      />

      <Card>
        {/* En-tête de fiche : avatar + identité + badge de statut */}
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-6">
          <Avatar name={fullName(teacher)} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">
              {fullName(teacher)}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {teacher.email || "Aucune adresse e-mail"}
            </p>
          </div>
          <div className="ml-auto">
            {teacher.is_active ? (
              <Badge variant="success">Actif</Badge>
            ) : (
              <Badge variant="neutral">Inactif</Badge>
            )}
          </div>
        </div>

        <CardContent className="pt-6">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Info label="Téléphone">{teacher.phone || "—"}</Info>
            <Info label="Tarif horaire">
              <span className="tabular-nums">
                {teacher.hourly_rate ? `${teacher.hourly_rate} €/h` : "—"}
              </span>
            </Info>
            <Info label="Langues enseignées">
              <div className="flex flex-wrap gap-1">
                {teacher.languages.length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  teacher.languages.map((lid) => (
                    <Badge key={lid} variant="neutral">
                      {nameOf(lid)}
                    </Badge>
                  ))
                )}
              </div>
            </Info>
            <Info label="Qualifications">
              <span className="whitespace-pre-line">
                {teacher.qualifications || "—"}
              </span>
            </Info>
          </dl>
        </CardContent>
      </Card>

      {/* Confirmation de suppression */}
      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!deleting) setConfirmOpen(false);
        }}
        title="Supprimer cet enseignant ?"
        description={`${fullName(teacher)} sera définitivement retiré du corps enseignant.`}
      >
        {deleteError && (
          <p
            role="alert"
            className="mb-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {deleteError}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Cette action est irréversible. Les données associées à cet enseignant
          seront perdues.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => setConfirmOpen(false)}
            disabled={deleting}
          >
            Annuler
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 aria-hidden="true" />
            )}
            Supprimer
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
