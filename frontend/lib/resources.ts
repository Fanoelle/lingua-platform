/**
 * Couche « ressources métier » Campus (Phase 1).
 *
 * Centralise :
 *   - les TYPES des entités exposées par l'API DRF (Apprenants, Enseignants,
 *     Cours, Langues) ;
 *   - les FETCHERS paginés/filtrables qui s'appuient sur le client `api`
 *     (lib/api.ts) — donc auth JWT, refresh et gestion d'erreur réutilisés ;
 *   - les MÉTADONNÉES d'affichage (niveaux CECRL, statuts) avec leur variante
 *     de badge. La couleur n'est jamais le seul vecteur d'info : chaque méta
 *     porte un libellé explicite.
 *
 * DRF renvoie `{ count, next, previous, results }` (pagination).
 */

import { api } from "@/lib/api";
import type { BadgeProps } from "@/components/ui/badge";

/* ─────────────────────────── Pagination DRF ────────────────────────────── */

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Variante de badge réutilisable (sous-ensemble de BadgeProps["variant"]). */
type BadgeVariant = NonNullable<BadgeProps["variant"]>;

/* ─────────────────────────────── Entités ───────────────────────────────── */

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const STUDENT_STATUSES = [
  "prospect",
  "actif",
  "en_pause",
  "diplome",
  "abandon",
] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export interface Student {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  native_language: string;
  /** Date de naissance ISO (YYYY-MM-DD) ; facultative. */
  birth_date: string | null;
  current_level: CefrLevel | null;
  status: StudentStatus;
  goals: string;
}

export interface Teacher {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  /** Langues enseignées (M2M : identifiants). */
  languages: number[];
  qualifications: string;
  hourly_rate: string | number;
  is_active: boolean;
}

// Aligné sur Course.CourseType du backend (courses/models.py).
export const COURSE_TYPES = [
  "collectif",
  "individuel",
  "intensif",
  "en_ligne",
  "presentiel",
] as const;
export type CourseType = (typeof COURSE_TYPES)[number];

export interface Course {
  id: number;
  title: string;
  language: number;
  level: CefrLevel;
  course_type: string;
  capacity_min: number;
  capacity_max: number;
  description: string;
  is_active: boolean;
}

export interface Language {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
}

/* ───────────────────────── Métadonnées d'affichage ─────────────────────── */

export const STUDENT_STATUS_META: Record<
  StudentStatus,
  { label: string; variant: BadgeVariant }
> = {
  prospect: { label: "Prospect", variant: "neutral" },
  actif: { label: "Actif", variant: "success" },
  en_pause: { label: "En pause", variant: "warning" },
  diplome: { label: "Diplômé", variant: "primary" },
  abandon: { label: "Abandon", variant: "danger" },
};

/**
 * Couleur indicative par palier CECRL (A = débutant … C = avancé).
 * Doublée du libellé du niveau côté UI (jamais la couleur seule).
 */
export const CEFR_LEVEL_META: Record<CefrLevel, { variant: BadgeVariant }> = {
  A1: { variant: "neutral" },
  A2: { variant: "neutral" },
  B1: { variant: "accent" },
  B2: { variant: "accent" },
  C1: { variant: "primary" },
  C2: { variant: "primary" },
};

export const COURSE_TYPE_LABELS: Record<string, string> = {
  collectif: "Collectif",
  individuel: "Individuel",
  intensif: "Intensif",
  en_ligne: "En ligne",
  presentiel: "Présentiel",
};

export function courseTypeLabel(value: string): string {
  return COURSE_TYPE_LABELS[value] ?? value;
}

/** Nom complet d'une personne (apprenant / enseignant). */
export function fullName(p: { first_name: string; last_name: string }): string {
  return `${p.first_name} ${p.last_name}`.trim();
}

/* ───────────────────────── Construction des query ──────────────────────── */

export interface ListParams {
  page?: number;
  search?: string;
  /** Filtres supplémentaires (statut, niveau, langue…). */
  filters?: Record<string, string | number | boolean | undefined>;
}

function buildQuery(params: ListParams = {}): string {
  const sp = new URLSearchParams();
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  if (params.search) sp.set("search", params.search);
  if (params.filters) {
    for (const [key, value] of Object.entries(params.filters)) {
      if (value !== undefined && value !== "") sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

/* ───────────────────────────────  Fetchers  ────────────────────────────── */

/** Fabrique un jeu de fetchers CRUD typés pour une ressource DRF donnée. */
function makeResource<T, TCreate = Partial<T>>(base: string) {
  return {
    list: (params?: ListParams) =>
      api.get<Paginated<T>>(`${base}/${buildQuery(params)}`),
    get: (id: number | string) => api.get<T>(`${base}/${id}/`),
    create: (payload: TCreate) => api.post<T>(`${base}/`, payload),
    update: (id: number | string, payload: Partial<TCreate>) =>
      api.patch<T>(`${base}/${id}/`, payload),
    remove: (id: number | string) => api.delete<void>(`${base}/${id}/`),
  };
}

export type StudentCreate = Omit<Student, "id">;
export type TeacherCreate = Omit<Teacher, "id">;
export type CourseCreate = Omit<Course, "id">;
export type LanguageCreate = Omit<Language, "id">;

export const studentsApi = makeResource<Student, StudentCreate>("/students");
export const teachersApi = makeResource<Teacher, TeacherCreate>("/teachers");
export const coursesApi = makeResource<Course, CourseCreate>("/courses");
export const languagesApi = makeResource<Language, LanguageCreate>("/languages");

/* ═══════════════════════════════════════════════════════════════════════════
 *  PHASES 2 & 3 — Paramétrage, planning (exploitation) et facturation (finance)
 * ══════════════════════════════════════════════════════════════════════════ */

/* ───────────────────────── Institut / Paramètres ───────────────────────── */

export interface Room {
  id: number;
  name: string;
  capacity: number;
  equipment: string;
  location: string;
  is_active: boolean;
}
export type RoomCreate = Omit<Room, "id">;

export interface InstituteSettings {
  id: number;
  name: string;
  legal_name: string;
  address: string;
  email: string;
  phone: string;
  currency: string;
  invoice_prefix: string;
  payment_terms_days: number;
  absence_threshold: number;
  updated_at: string;
}

/* ─────────────────────────────── Tarifs ────────────────────────────────── */

export const TARIFF_MODES = ["session", "package", "subscription"] as const;
export type TariffMode = (typeof TARIFF_MODES)[number];

export const TARIFF_MODE_LABELS: Record<TariffMode, string> = {
  session: "À la séance",
  package: "Forfait",
  subscription: "Abonnement",
};

export interface Tariff {
  id: number;
  name: string;
  mode: TariffMode;
  mode_display?: string;
  amount: string | number;
  language: number | null;
  language_name?: string | null;
  is_active: boolean;
}
export type TariffCreate = Omit<Tariff, "id" | "mode_display" | "language_name">;

/* ─────────────────────────── Inscriptions ──────────────────────────────── */

export const ENROLLMENT_STATUSES = [
  "active",
  "waitlist",
  "completed",
  "cancelled",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const ENROLLMENT_STATUS_META: Record<
  EnrollmentStatus,
  { label: string; variant: BadgeVariant }
> = {
  active: { label: "Inscrit", variant: "success" },
  waitlist: { label: "Liste d'attente", variant: "warning" },
  completed: { label: "Terminé", variant: "primary" },
  cancelled: { label: "Annulé", variant: "danger" },
};

export const PRICING_MODE_LABELS: Record<TariffMode, string> = TARIFF_MODE_LABELS;

export interface Enrollment {
  id: number;
  student: number;
  student_name?: string;
  course: number;
  course_title?: string;
  status: EnrollmentStatus;
  status_display?: string;
  pricing_mode: TariffMode;
  pricing_mode_display?: string;
  discount_percent: string | number;
  scholarship: boolean;
  enrolled_at?: string;
  notes: string;
}
export type EnrollmentCreate = Pick<
  Enrollment,
  "student" | "course" | "status" | "pricing_mode" | "discount_percent" | "scholarship" | "notes"
>;

/* ──────────────────────────── Séances (planning) ───────────────────────── */

export const SESSION_STATUSES = [
  "planned",
  "confirmed",
  "done",
  "cancelled",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_STATUS_META: Record<
  SessionStatus,
  { label: string; variant: BadgeVariant }
> = {
  planned: { label: "Planifiée", variant: "neutral" },
  confirmed: { label: "Confirmée", variant: "primary" },
  done: { label: "Terminée", variant: "success" },
  cancelled: { label: "Annulée", variant: "danger" },
};

export interface Session {
  id: number;
  course: number;
  course_title?: string;
  language_name?: string;
  level?: string;
  teacher: number | null;
  teacher_name?: string | null;
  room: number | null;
  room_name?: string | null;
  start: string;
  end: string;
  status: SessionStatus;
  status_display?: string;
  duration_hours?: number;
  notes: string;
}
export type SessionCreate = Pick<
  Session,
  "course" | "teacher" | "room" | "start" | "end" | "status" | "notes"
>;

export interface SessionCalendar extends Session {
  room_conflict: boolean;
  teacher_conflict: boolean;
  student_conflict: boolean;
}

/** Rapport de conflits renvoyé par `/sessions/check-conflicts/`. */
export interface ConflictReport {
  room: { session_id: number; label: string }[];
  teacher: { session_id: number; label: string }[];
  students: { student_id: number; student: string; course: string; session_id: number }[];
  has_blocking: boolean;
  has_warning: boolean;
}

/* ─────────────────────────────── Présences ─────────────────────────────── */

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "excused",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; variant: BadgeVariant }
> = {
  present: { label: "Présent", variant: "success" },
  absent: { label: "Absent", variant: "danger" },
  late: { label: "En retard", variant: "warning" },
  excused: { label: "Justifiée", variant: "accent" },
};

export interface Attendance {
  id: number;
  session: number;
  student: number;
  student_name?: string;
  status: AttendanceStatus;
  status_display?: string;
  recorded_at?: string;
}

/** Ligne de feuille de présence (status nul = pas encore pointé). */
export interface AttendanceRow {
  id: number | null;
  session: number;
  student: number;
  student_name: string;
  status: AttendanceStatus | null;
  status_display: string | null;
  recorded_at: string | null;
}

/* ─────────────────────────────── Facturation ───────────────────────────── */

export const INVOICE_STATUSES = ["draft", "sent", "paid", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; variant: BadgeVariant }
> = {
  draft: { label: "Brouillon", variant: "neutral" },
  sent: { label: "Émise", variant: "primary" },
  paid: { label: "Payée", variant: "success" },
  cancelled: { label: "Annulée", variant: "danger" },
};

export type PaymentStatus = "paid" | "partial" | "unpaid";
export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; variant: BadgeVariant }
> = {
  paid: { label: "Soldée", variant: "success" },
  partial: { label: "Partielle", variant: "warning" },
  unpaid: { label: "Impayée", variant: "danger" },
};

export const PAYMENT_METHODS = [
  "cash",
  "card",
  "transfer",
  "check",
  "other",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Espèces",
  card: "Carte bancaire",
  transfer: "Virement",
  check: "Chèque",
  other: "Autre",
};

export interface InvoiceLine {
  id?: number;
  label: string;
  quantity: string | number;
  unit_price: string | number;
  line_total?: string | number;
}

export interface Payment {
  id: number;
  invoice: number;
  amount: string | number;
  method: PaymentMethod;
  method_display?: string;
  received_at: string;
  reference: string;
  created_at?: string;
}
export type PaymentCreate = Pick<
  Payment,
  "invoice" | "amount" | "method" | "received_at" | "reference"
>;

export interface Invoice {
  id: number;
  number: string;
  student: number;
  student_name?: string;
  enrollment: number | null;
  issue_date: string;
  due_date: string;
  status: InvoiceStatus;
  status_display?: string;
  notes: string;
  created_at?: string;
  lines: InvoiceLine[];
  payments: Payment[];
  total: string | number;
  total_paid: string | number;
  balance: string | number;
  payment_status: PaymentStatus;
  is_overdue: boolean;
}
export type InvoiceCreate = {
  student: number;
  enrollment?: number | null;
  issue_date?: string;
  due_date: string;
  status: InvoiceStatus;
  notes?: string;
  lines: InvoiceLine[];
};

/* ───────────────────────── Pilotage / statistiques ─────────────────────── */

export interface DashboardStats {
  students_total: number;
  students_active: number;
  prospects: number;
  teachers_active: number;
  enrollments_active: number;
  fill_rate: number;
  /** Champs « pilotage » : null pour les profils non managers (RBAC). */
  revenue_month: string | null;
  unpaid_total: string | null;
  overdue_count: number | null;
  attendance_rate: number | null;
  absences: number | null;
  at_risk_count: number | null;
  sessions_today: number;
  cefr_distribution: { level: CefrLevel; count: number }[];
  upcoming_sessions: {
    id: number;
    start: string;
    course: string;
    teacher: string | null;
    room: string;
  }[];
}

/** Une alerte d'absentéisme (couple apprenant / cours au seuil). */
export interface AttendanceAlert {
  student_id: number;
  student: string;
  course_id: number;
  course: string;
  absences: number;
}

export const attendanceAlertsApi = {
  list: () =>
    api.get<{ threshold: number; alerts: AttendanceAlert[] }>(
      "/attendance-alerts/",
    ),
};

export interface TeacherHoursRow {
  teacher_id: number;
  teacher: string;
  sessions_count: number;
  total_hours: number;
  hourly_rate: string;
  amount: string;
}

/* ────────────────────────── Fetchers Phases 2 & 3 ──────────────────────── */

export const roomsApi = makeResource<Room, RoomCreate>("/rooms");
export const tariffsApi = makeResource<Tariff, TariffCreate>("/tariffs");
export const enrollmentsApi = makeResource<Enrollment, EnrollmentCreate>(
  "/enrollments",
);
export const invoicesApi = makeResource<Invoice, InvoiceCreate>("/invoices");
export const paymentsApi = makeResource<Payment, PaymentCreate>("/payments");

/** Séances : CRUD standard + feed calendrier + contrôle des conflits. */
export const sessionsApi = {
  ...makeResource<Session, SessionCreate>("/sessions"),
  calendar: (fromISO: string, toISO: string) =>
    api.get<SessionCalendar[]>(
      `/sessions/calendar/?from=${encodeURIComponent(fromISO)}&to=${encodeURIComponent(toISO)}`,
    ),
  checkConflicts: (payload: {
    course: number;
    teacher?: number | null;
    room?: number | null;
    start: string;
    end: string;
    id?: number;
  }) => api.post<ConflictReport>("/sessions/check-conflicts/", payload),
};

/** Présences : CRUD standard + feuille de présence d'une séance. */
export const attendancesApi = {
  ...makeResource<Attendance, Partial<Attendance>>("/attendances"),
  forSession: (sessionId: number) =>
    api.get<AttendanceRow[]>(`/attendances/for-session/${sessionId}/`),
};

/** Réglages globaux de l'institut (objet unique). */
export const instituteApi = {
  get: () => api.get<InstituteSettings>("/institute/settings/"),
  update: (payload: Partial<InstituteSettings>) =>
    api.patch<InstituteSettings>("/institute/settings/", payload),
};

/** Pilotage : KPI agrégés et relevé d'heures. */
export const statsApi = {
  dashboard: () => api.get<DashboardStats>("/stats/dashboard/"),
  teacherHours: (fromISO?: string, toISO?: string) => {
    const sp = new URLSearchParams();
    if (fromISO) sp.set("from", fromISO);
    if (toISO) sp.set("to", toISO);
    const qs = sp.toString();
    return api.get<TeacherHoursRow[]>(
      `/billing/teacher-hours/${qs ? `?${qs}` : ""}`,
    );
  },
};

/* ─────────────────────── Exports tableur (CSV) — § 3.10 ─────────────────── */

/** Construit le chemin d'export CSV des factures (filtres optionnels). */
export function invoicesCsvPath(
  filters?: Record<string, string | number | undefined>,
): string {
  const sp = new URLSearchParams();
  if (filters) {
    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== "") sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return `/invoices/csv/${qs ? `?${qs}` : ""}`;
}

/** Chemin d'export CSV du relevé d'heures enseignants (période optionnelle). */
export function teacherHoursCsvPath(fromISO?: string, toISO?: string): string {
  const sp = new URLSearchParams({ export: "csv" });
  if (fromISO) sp.set("from", fromISO);
  if (toISO) sp.set("to", toISO);
  return `/billing/teacher-hours/?${sp.toString()}`;
}

/* ═══════════════════════════════════════════════════════════════════════════
 *  PHASE 4 — Pédagogie (évaluations, progression CECRL, attestations)
 * ══════════════════════════════════════════════════════════════════════════ */

/* ─────────────────────────── Évaluations & notes ───────────────────────── */

export const EVALUATION_KINDS = ["test", "exam", "homework"] as const;
export type EvaluationKind = (typeof EVALUATION_KINDS)[number];

export const EVALUATION_KIND_META: Record<
  EvaluationKind,
  { label: string; variant: BadgeVariant }
> = {
  test: { label: "Test", variant: "neutral" },
  exam: { label: "Examen", variant: "primary" },
  homework: { label: "Devoir", variant: "accent" },
};

export interface EvaluationResult {
  id: number;
  evaluation: number;
  student: number;
  student_name?: string;
  score: string | number;
  max_score?: string | number;
  percentage?: number;
  comment: string;
  recorded_at?: string;
}
export type EvaluationResultCreate = Pick<
  EvaluationResult,
  "evaluation" | "student" | "score" | "comment"
>;

export interface Evaluation {
  id: number;
  course: number;
  course_title?: string;
  title: string;
  kind: EvaluationKind;
  kind_display?: string;
  date: string;
  max_score: string | number;
  description: string;
  results: EvaluationResult[];
  results_count?: number;
  created_at?: string;
}
export type EvaluationCreate = {
  course: number;
  title: string;
  kind: EvaluationKind;
  date: string;
  max_score: string | number;
  description?: string;
};

/* ──────────────────── Progression par compétence (CECRL) ───────────────── */

export const SKILLS = [
  "oral_expression",
  "written_expression",
  "oral_comprehension",
  "written_comprehension",
] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, string> = {
  oral_expression: "Expression orale",
  written_expression: "Expression écrite",
  oral_comprehension: "Compréhension orale",
  written_comprehension: "Compréhension écrite",
};

export interface SkillAssessment {
  id: number;
  student: number;
  student_name?: string;
  skill: Skill;
  skill_display?: string;
  level: CefrLevel;
  date: string;
  comment: string;
  created_at?: string;
}
export type SkillAssessmentCreate = Pick<
  SkillAssessment,
  "student" | "skill" | "level" | "date" | "comment"
>;

/* ──────────────────────── Passage de niveau CECRL ──────────────────────── */

export interface LevelChange {
  id: number;
  student: number;
  student_name?: string;
  from_level: CefrLevel | "";
  to_level: CefrLevel;
  date: string;
  reason: string;
  created_at?: string;
}
export type LevelChangeCreate = Pick<
  LevelChange,
  "student" | "from_level" | "to_level" | "date" | "reason"
>;

/* ───────────────────────────── Attestations ────────────────────────────── */

export const CERTIFICATE_KINDS = ["attendance", "level", "completion"] as const;
export type CertificateKind = (typeof CERTIFICATE_KINDS)[number];

export const CERTIFICATE_KIND_LABELS: Record<CertificateKind, string> = {
  attendance: "Attestation d'assiduité",
  level: "Attestation de niveau",
  completion: "Certificat de fin de parcours",
};

export interface Certificate {
  id: number;
  student: number;
  student_name?: string;
  course: number | null;
  course_title?: string | null;
  kind: CertificateKind;
  kind_display?: string;
  level: CefrLevel | "";
  reference: string;
  issue_date: string;
  mention: string;
  created_at?: string;
}
export type CertificateCreate = {
  student: number;
  course?: number | null;
  kind: CertificateKind;
  level?: CefrLevel | "";
  issue_date?: string;
  mention?: string;
};

/* ─────────────────────────── Fetchers Phase 4 ──────────────────────────── */

export const evaluationsApi = makeResource<Evaluation, EvaluationCreate>(
  "/evaluations",
);
export const evaluationResultsApi = makeResource<
  EvaluationResult,
  EvaluationResultCreate
>("/evaluation-results");
export const skillAssessmentsApi = makeResource<
  SkillAssessment,
  SkillAssessmentCreate
>("/skill-assessments");
export const levelChangesApi = makeResource<LevelChange, LevelChangeCreate>(
  "/level-changes",
);
export const certificatesApi = makeResource<Certificate, CertificateCreate>(
  "/certificates",
);

/** Taille de page DRF par défaut (sert au calcul du nombre de pages). */
export const PAGE_SIZE = 20;
