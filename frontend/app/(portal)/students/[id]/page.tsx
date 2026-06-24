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
import { StudentEnrollments } from "./student-enrollments";
import { StudentProgression } from "./student-progression";
import { StudentCertificates } from "./student-certificates";
import { useAuth } from "@/hooks/use-auth";
import { formatDate } from "@/lib/format";
import {
  CEFR_LEVEL_META,
  STUDENT_STATUS_META,
  fullName,
  studentsApi,
  type Student,
} from "@/lib/resources";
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

/** Ligne d'information clé/valeur d'une fiche. */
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

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { role } = useAuth();
  const canManage = role === "admin" || role === "staff";
  // Suivi pédagogique : équipe enseignante + back-office.
  const canTeach = canManage || role === "teacher";
  const id = params.id;

  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      setStudent(await studentsApi.get(id));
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
    if (!student) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await studentsApi.remove(student.id);
      router.push("/students");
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
          title="Apprenant introuvable"
          backHref="/students"
          backLabel="Retour aux apprenants"
        />
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Cet apprenant n&apos;existe pas ou a été supprimé.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card>
          <ErrorState message={error ?? undefined} onRetry={load} />
        </Card>
      </div>
    );
  }

  const statusMeta = STUDENT_STATUS_META[student.status];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={fullName(student)}
        backHref="/students"
        backLabel="Retour aux apprenants"
        actions={
          <>
            <Link
              href={`/students/${student.id}/edit`}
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
        {/* En-tête de fiche : avatar + identité + badges de statut */}
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-6">
          <Avatar name={fullName(student)} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">
              {fullName(student)}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {student.email || "Aucune adresse e-mail"}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            {student.current_level && (
              <Badge variant={CEFR_LEVEL_META[student.current_level].variant}>
                Niveau {student.current_level}
              </Badge>
            )}
          </div>
        </div>

        <CardContent className="pt-6">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Info label="Téléphone">{student.phone || "—"}</Info>
            <Info label="Langue maternelle">
              {student.native_language || "—"}
            </Info>
            <Info label="Niveau CECRL">
              {student.current_level ? (
                <Badge variant={CEFR_LEVEL_META[student.current_level].variant}>
                  {student.current_level}
                </Badge>
              ) : (
                <span className="text-muted-foreground">Non évalué</span>
              )}
            </Info>
            <Info label="Date de naissance">
              {formatDate(student.birth_date)}
            </Info>
            <Info label="Objectifs">
              <span className="whitespace-pre-line">
                {student.goals || "—"}
              </span>
            </Info>
          </dl>
        </CardContent>
      </Card>

      {/* Inscriptions de l'apprenant (§ 3.5) */}
      <StudentEnrollments studentId={student.id} canManage={canManage} />

      {/* Progression pédagogique : compétences, notes, passages de niveau (§ 3.7) */}
      <StudentProgression
        studentId={student.id}
        currentLevel={student.current_level}
        canManage={canTeach}
        onLevelChanged={load}
      />

      {/* Attestations / certificats (§ 3.7) */}
      <StudentCertificates
        studentId={student.id}
        defaultLevel={student.current_level}
        canManage={canManage}
      />

      {/* Confirmation de suppression */}
      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!deleting) setConfirmOpen(false);
        }}
        title="Supprimer cet apprenant ?"
        description={`${fullName(student)} sera définitivement retiré de l'institut.`}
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
          Cette action est irréversible. Les données associées à cet apprenant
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
