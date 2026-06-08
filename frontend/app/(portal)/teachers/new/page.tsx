"use client";

import { PageHeader } from "@/components/resource/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { TeacherForm } from "../teacher-form";

export default function NewTeacherPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Nouvel enseignant"
        description="Renseignez la fiche de l'enseignant."
        backHref="/teachers"
        backLabel="Retour aux enseignants"
      />
      <Card>
        <CardContent className="pt-6">
          <TeacherForm />
        </CardContent>
      </Card>
    </div>
  );
}
