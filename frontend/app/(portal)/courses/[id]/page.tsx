"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, Loader2, Pencil, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { PageHeader } from "@/components/resource/page-header";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { CourseRoster } from "./course-roster";
import { CourseEvaluations } from "./course-evaluations";
import { useAuth } from "@/hooks/use-auth";
import { useLanguages } from "@/hooks/use-languages";
import {
  CEFR_LEVEL_META,
  courseTypeLabel,
  coursesApi,
  type Course,
} from "@/lib/resources";
import { ApiError } from "@/lib/api";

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

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { role } = useAuth();
  // Saisie pédagogique : équipe enseignante + back-office.
  const canTeach = role === "admin" || role === "staff" || role === "teacher";
  const id = params.id;

  const [course, setCourse] = useState<Course | null>(null);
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
      setCourse(await coursesApi.get(id));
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
    if (!course) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await coursesApi.remove(course.id);
      router.push("/courses");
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
          title="Cours introuvable"
          backHref="/courses"
          backLabel="Retour aux cours"
        />
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Ce cours n&apos;existe pas ou a été supprimé.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !course) {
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
        title={course.title}
        backHref="/courses"
        backLabel="Retour aux cours"
        actions={
          <>
            <Link
              href={`/courses/${course.id}/edit`}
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
        {/* En-tête de fiche : pastille + intitulé + badges */}
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-6">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <BookOpen className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">
              {course.title}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {nameOf(course.language)} · {courseTypeLabel(course.course_type)}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {course.is_active ? (
              <Badge variant="success">Ouvert</Badge>
            ) : (
              <Badge variant="neutral">Fermé</Badge>
            )}
            <Badge variant={CEFR_LEVEL_META[course.level].variant}>
              Niveau {course.level}
            </Badge>
          </div>
        </div>

        <CardContent className="pt-6">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Info label="Langue">{nameOf(course.language)}</Info>
            <Info label="Type de cours">
              {courseTypeLabel(course.course_type)}
            </Info>
            <Info label="Niveau CECRL">
              <Badge variant={CEFR_LEVEL_META[course.level].variant}>
                {course.level}
              </Badge>
            </Info>
            <Info label="Capacité">
              <span className="tabular-nums">
                {course.capacity_min} à {course.capacity_max} apprenants
              </span>
            </Info>
            <Info label="Description">
              <span className="whitespace-pre-line">
                {course.description || "—"}
              </span>
            </Info>
          </dl>
        </CardContent>
      </Card>

      {/* Inscrits au cours + liste d'attente (§ 3.4/3.5) */}
      <CourseRoster courseId={course.id} capacityMax={course.capacity_max} />

      {/* Évaluations et saisie des notes (§ 3.7) */}
      <CourseEvaluations courseId={course.id} canManage={canTeach} />

      {/* Confirmation de suppression */}
      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!deleting) setConfirmOpen(false);
        }}
        title="Supprimer ce cours ?"
        description={`« ${course.title} » sera définitivement retiré du catalogue.`}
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
          Cette action est irréversible. Les séances et inscriptions liées à ce
          cours pourraient être affectées.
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
