"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/resource/page-header";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { coursesApi, type Course } from "@/lib/resources";
import { ApiError } from "@/lib/api";
import { CourseForm } from "../../course-form";

export default function EditCoursePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCourse(await coursesApi.get(id));
    } catch (err) {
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

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={course ? `Modifier — ${course.title}` : "Modifier le cours"}
        backHref={`/courses/${id}`}
        backLabel="Retour à la fiche"
      />
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <CardSkeleton />
          ) : error || !course ? (
            <ErrorState message={error ?? undefined} onRetry={load} />
          ) : (
            <CourseForm initial={course} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
