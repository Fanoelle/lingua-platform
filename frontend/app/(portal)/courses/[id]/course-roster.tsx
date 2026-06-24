"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import {
  ENROLLMENT_STATUS_META,
  enrollmentsApi,
  type Enrollment,
} from "@/lib/resources";

/**
 * Liste des inscrits d'un cours (cahier des charges § 3.4/3.5).
 *
 * Affiche les apprenants inscrits (actifs) et la liste d'attente, avec un
 * indicateur de remplissage par rapport à la capacité maximale. L'inscription
 * elle-même se fait depuis la fiche apprenant ; cette vue est consultative.
 */
export function CourseRoster({
  courseId,
  capacityMax,
}: {
  courseId: number;
  capacityMax: number;
}) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await enrollmentsApi.list({ filters: { course: courseId } });
      setEnrollments(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = enrollments.filter((e) => e.status === "active");
  const waitlist = enrollments.filter((e) => e.status === "waitlist");
  const fill = capacityMax > 0 ? Math.min(active.length / capacityMax, 1) : 0;
  const isFull = capacityMax > 0 && active.length >= capacityMax;

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight">Inscrits</h2>
        </div>
        {!loading && !error && (
          <div className="flex items-center gap-2">
            <Badge variant={isFull ? "warning" : "success"}>
              {active.length}/{capacityMax} places
            </Badge>
            {waitlist.length > 0 && (
              <Badge variant="warning">
                {waitlist.length} en attente
              </Badge>
            )}
          </div>
        )}
      </div>

      <CardContent className="pt-5">
        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
            Chargement…
          </p>
        ) : error ? (
          <div className="py-6 text-center">
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Réessayer
            </Button>
          </div>
        ) : (
          <>
            {/* Jauge de remplissage (doublée d'un libellé chiffré). */}
            <div className="mb-5">
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={active.length}
                aria-valuemin={0}
                aria-valuemax={capacityMax}
                aria-label="Taux de remplissage"
              >
                <div
                  className={
                    isFull
                      ? "h-full rounded-full bg-warning transition-all"
                      : "h-full rounded-full bg-primary transition-all"
                  }
                  style={{ width: `${Math.round(fill * 100)}%` }}
                />
              </div>
            </div>

            {active.length === 0 && waitlist.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Aucun apprenant inscrit pour le moment.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {[...active, ...waitlist].map((enr) => {
                  const meta = ENROLLMENT_STATUS_META[enr.status];
                  return (
                    <li
                      key={enr.id}
                      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <Link
                        href={`/students/${enr.student}`}
                        className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {enr.student_name ?? `Apprenant #${enr.student}`}
                      </Link>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
