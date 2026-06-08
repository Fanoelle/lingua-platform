"use client";

import { PageHeader } from "@/components/resource/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StudentForm } from "../student-form";

export default function NewStudentPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Nouvel apprenant"
        description="Renseignez la fiche de l'apprenant."
        backHref="/students"
        backLabel="Retour aux apprenants"
      />
      <Card>
        <CardContent className="pt-6">
          <StudentForm />
        </CardContent>
      </Card>
    </div>
  );
}
