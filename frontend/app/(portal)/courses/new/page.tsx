"use client";

import { PageHeader } from "@/components/resource/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CourseForm } from "../course-form";

export default function NewCoursePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Nouveau cours"
        description="Définissez un cours du catalogue."
        backHref="/courses"
        backLabel="Retour aux cours"
      />
      <Card>
        <CardContent className="pt-6">
          <CourseForm />
        </CardContent>
      </Card>
    </div>
  );
}
