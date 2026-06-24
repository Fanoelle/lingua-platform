"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CalendarDays,
  Download,
  GraduationCap,
  Loader2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/resource/page-header";
import { useAuth } from "@/hooks/use-auth";
import { downloadFile } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import {
  CEFR_LEVEL_META,
  CERTIFICATE_KIND_LABELS,
  ENROLLMENT_STATUS_META,
  PAYMENT_STATUS_META,
  SKILLS,
  SKILL_LABELS,
  certificatesApi,
  enrollmentsApi,
  invoicesApi,
  sessionsApi,
  skillAssessmentsApi,
  type CefrLevel,
  type Certificate,
  type Enrollment,
  type Invoice,
  type Session,
  type Skill,
  type SkillAssessment,
} from "@/lib/resources";

/**
 * Portail personnel « Mon espace » (cahier des charges § 2, § 3.10).
 *
 * Affiche les données de l'utilisateur connecté selon son rôle :
 *  - apprenant : ses prochaines séances, ses inscriptions, sa progression,
 *    ses factures et ses attestations ;
 *  - enseignant : ses prochaines séances et ses cours.
 * L'API étant cloisonnée par utilisateur, ces vues ne renvoient que les
 * données qui le concernent.
 */
export default function MyAreaPage() {
  const { user, role } = useAuth();

  if (role === "teacher") {
    return <TeacherArea />;
  }
  if (role === "student") {
    return <LearnerArea studentId={user?.student_id ?? null} />;
  }
  // Les profils de gestion utilisent le tableau de bord global.
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Mon espace" />
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Cet espace personnel est destiné aux apprenants et aux enseignants.
        </CardContent>
      </Card>
    </div>
  );
}

/* ─────────────────────────── Section générique ─────────────────────────── */

function Section({
  title,
  icon: Icon,
  children,
  action,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <Icon className="size-5 text-primary" aria-hidden={true} />
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        </div>
        {action}
      </div>
      <CardContent className="pt-5">{children}</CardContent>
    </Card>
  );
}

function Spinner() {
  return (
    <p className="py-4 text-center text-sm text-muted-foreground">
      <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden={true} />
      Chargement…
    </p>
  );
}

/* ──────────────────────────── Espace apprenant ─────────────────────────── */

function LearnerArea({ studentId }: { studentId: number | null }) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[] | null>(null);
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [skills, setSkills] = useState<SkillAssessment[] | null>(null);
  const [certificates, setCertificates] = useState<Certificate[] | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);

  useEffect(() => {
    const now = new Date();
    const to = new Date(now.getTime() + 30 * 86400000);
    sessionsApi
      .calendar(now.toISOString(), to.toISOString())
      .then((rows) =>
        setSessions(rows.filter((s) => s.status !== "cancelled").slice(0, 5)),
      )
      .catch(() => setSessions([]));
    enrollmentsApi
      .list()
      .then((r) => setEnrollments(r.results))
      .catch(() => setEnrollments([]));
    invoicesApi
      .list()
      .then((r) => setInvoices(r.results))
      .catch(() => setInvoices([]));
    certificatesApi
      .list()
      .then((r) => setCertificates(r.results))
      .catch(() => setCertificates([]));
    if (studentId) {
      skillAssessmentsApi
        .list({ filters: { student: studentId } })
        .then((r) => setSkills(r.results))
        .catch(() => setSkills([]));
    } else {
      setSkills([]);
    }
  }, [studentId]);

  // Dernier niveau par compétence.
  const latestBySkill = new Map<Skill, SkillAssessment>();
  for (const a of skills ?? []) {
    if (!latestBySkill.has(a.skill)) latestBySkill.set(a.skill, a);
  }

  async function downloadCertificate(cert: Certificate) {
    setDownloading(cert.id);
    try {
      await downloadFile(
        `/certificates/${cert.id}/pdf/`,
        `attestation-${cert.reference}.pdf`,
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={`Bonjour ${user?.first_name || ""}`.trim()}
        description="Votre planning, vos paiements et votre progression."
      />

      {/* Prochaines séances */}
      <Section title="Mes prochaines séances" icon={CalendarDays}>
        {sessions === null ? (
          <Spinner />
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune séance à venir.</p>
        ) : (
          <ul className="divide-y divide-border">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.course_title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(s.start)}
                    {s.room_name ? ` · ${s.room_name}` : " · À distance"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Inscriptions */}
      <Section title="Mes cours" icon={BookOpen}>
        {enrollments === null ? (
          <Spinner />
        ) : enrollments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune inscription.</p>
        ) : (
          <ul className="divide-y divide-border">
            {enrollments.map((e) => {
              const meta = ENROLLMENT_STATUS_META[e.status];
              return (
                <li key={e.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {e.course_title}
                  </span>
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {/* Progression par compétence */}
      <Section title="Ma progression" icon={TrendingUp}>
        {skills === null ? (
          <Spinner />
        ) : (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SKILLS.map((skill) => {
              const a = latestBySkill.get(skill);
              return (
                <div
                  key={skill}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <dt className="text-sm">{SKILL_LABELS[skill]}</dt>
                  <dd>
                    {a ? (
                      <Badge variant={CEFR_LEVEL_META[a.level as CefrLevel].variant}>
                        {a.level}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </Section>

      {/* Factures */}
      <Section title="Mes paiements" icon={Wallet}>
        {invoices === null ? (
          <Spinner />
        ) : invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune facture.</p>
        ) : (
          <ul className="divide-y divide-border">
            {invoices.map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{inv.number}</p>
                  <p className="text-xs text-muted-foreground">
                    Échéance {formatDate(inv.due_date)}
                  </p>
                </div>
                <span className="text-sm font-medium tabular-nums">
                  {formatMoney(inv.balance)}
                </span>
                <Badge variant={PAYMENT_STATUS_META[inv.payment_status].variant}>
                  {PAYMENT_STATUS_META[inv.payment_status].label}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Attestations */}
      <Section title="Mes attestations" icon={Award}>
        {certificates === null ? (
          <Spinner />
        ) : certificates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucune attestation pour le moment.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {certificates.map((cert) => (
              <li key={cert.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <span className="min-w-0 flex-1 truncate text-sm">
                  {CERTIFICATE_KIND_LABELS[cert.kind]}
                  {cert.level && ` · ${cert.level}`}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadCertificate(cert)}
                  disabled={downloading === cert.id}
                >
                  {downloading === cert.id ? (
                    <Loader2 className="animate-spin" aria-hidden={true} />
                  ) : (
                    <Download aria-hidden={true} />
                  )}
                  PDF
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

/* ──────────────────────────── Espace enseignant ────────────────────────── */

function TeacherArea() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[] | null>(null);

  useEffect(() => {
    const now = new Date();
    const to = new Date(now.getTime() + 30 * 86400000);
    sessionsApi
      .calendar(now.toISOString(), to.toISOString())
      .then((rows) =>
        setSessions(rows.filter((s) => s.status !== "cancelled")),
      )
      .catch(() => setSessions([]));
  }, []);

  // Cours distincts dérivés des séances à venir.
  const courses = new Map<number, string>();
  for (const s of sessions ?? []) {
    if (s.course_title) courses.set(s.course, s.course_title);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={`Bonjour ${user?.first_name || ""}`.trim()}
        description="Vos séances à venir et vos cours."
      />

      <Section
        title="Mes prochaines séances"
        icon={CalendarDays}
        action={
          <Link href="/schedule">
            <Button variant="outline" size="sm">
              Voir le planning
            </Button>
          </Link>
        }
      >
        {sessions === null ? (
          <Spinner />
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune séance à venir.</p>
        ) : (
          <ul className="divide-y divide-border">
            {sessions.slice(0, 8).map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.course_title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(s.start)}
                    {s.room_name ? ` · ${s.room_name}` : " · À distance"}
                  </p>
                </div>
                {s.level && <Badge variant="neutral">{s.level}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Mes cours" icon={GraduationCap}>
        {sessions === null ? (
          <Spinner />
        ) : courses.size === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun cours programmé à venir.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {[...courses.entries()].map(([id, title]) => (
              <li key={id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {title}
                </span>
                <Link
                  href={`/courses/${id}`}
                  className="text-sm text-primary hover:underline"
                >
                  Ouvrir
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
