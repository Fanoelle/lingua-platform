"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/resource/page-header";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { fullName, teachersApi, type Teacher } from "@/lib/resources";
import { ApiError } from "@/lib/api";
import { TeacherForm } from "../../teacher-form";

export default function EditTeacherPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTeacher(await teachersApi.get(id));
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
        title={teacher ? `Modifier — ${fullName(teacher)}` : "Modifier l'enseignant"}
        backHref={`/teachers/${id}`}
        backLabel="Retour à la fiche"
      />
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <CardSkeleton />
          ) : error || !teacher ? (
            <ErrorState message={error ?? undefined} onRetry={load} />
          ) : (
            <TeacherForm initial={teacher} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
