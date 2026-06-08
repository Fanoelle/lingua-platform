"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/resource/page-header";
import { CardSkeleton, ErrorState } from "@/components/resource/states";
import { studentsApi, fullName, type Student } from "@/lib/resources";
import { ApiError } from "@/lib/api";
import { StudentForm } from "../../student-form";

export default function EditStudentPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStudent(await studentsApi.get(id));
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
        title={student ? `Modifier — ${fullName(student)}` : "Modifier l'apprenant"}
        backHref={`/students/${id}`}
        backLabel="Retour à la fiche"
      />
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <CardSkeleton />
          ) : error || !student ? (
            <ErrorState message={error ?? undefined} onRetry={load} />
          ) : (
            <StudentForm initial={student} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
