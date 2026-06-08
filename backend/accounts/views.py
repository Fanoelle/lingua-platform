"""Vues DRF de l'app `accounts`."""

from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import permissions
from rest_framework.generics import RetrieveAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import User
from .serializers import UserSerializer

# Profils « pilotage » autorisés à voir les indicateurs financiers/assiduité.
MANAGEMENT_ROLES = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)


class MeView(RetrieveAPIView):
    """
    Endpoint `/api/auth/me/` : renvoie l'utilisateur actuellement authentifié.

    Pratique pour le frontend afin de récupérer le profil et le rôle après
    connexion JWT.
    """

    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):
        return self.request.user


class DashboardStatsView(APIView):
    """Indicateurs de pilotage agrégés (§ 3.10) — `GET /api/stats/dashboard/`.

    Renvoie des KPI calculés sur les données réelles : effectifs, taux de
    remplissage, revenus du mois, impayés, assiduité, répartition CECRL et
    prochaines séances. Les imports des apps de domaine sont paresseux pour
    rester indépendant de l'ordre de chargement.
    """

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        from billing.models import Invoice, Payment
        from courses.models import Course
        from scheduling.models import Attendance, Enrollment, Session
        from students.models import Student
        from teachers.models import Teacher

        today = timezone.localdate()
        month_start = today.replace(day=1)
        now = timezone.now()

        role = getattr(request.user, "role", None)
        is_mgmt = request.user.is_superuser or role in MANAGEMENT_ROLES

        # — Effectifs ————————————————————————————————————————————————— #
        student_counts = Student.objects.aggregate(
            total=Count("id"),
            active=Count("id", filter=Q(status=Student.Status.ACTIF)),
            prospects=Count("id", filter=Q(status=Student.Status.PROSPECT)),
        )
        teachers_active = Teacher.objects.filter(is_active=True).count()
        enrollments_active = Enrollment.objects.filter(
            status=Enrollment.Status.ACTIVE
        ).count()

        # — Taux de remplissage moyen des cours actifs ———————————————— #
        fill_rate = self._fill_rate(Course, Enrollment)

        # — Finance & assiduité (réservées au pilotage) ———————————————— #
        # Ces agrégats (revenus, impayés, assiduité) ne sont calculés et
        # exposés que pour les profils de pilotage ; sinon `None`.
        if is_mgmt:
            revenue_month = str(
                Payment.objects.filter(
                    received_at__gte=month_start, received_at__lte=today
                ).aggregate(s=Sum("amount"))["s"]
                or Decimal("0")
            )
            unpaid_total_dec, overdue_count = self._unpaid(Invoice)
            unpaid_total = str(unpaid_total_dec)
            attendance_rate, absences = self._attendance(Attendance)
            at_risk_count = self._at_risk_count(Attendance, Enrollment)
        else:
            revenue_month = unpaid_total = None
            overdue_count = attendance_rate = absences = at_risk_count = None

        # — Répartition CECRL (apprenants actifs) —————————————————————— #
        cefr = (
            Student.objects.filter(status=Student.Status.ACTIF)
            .exclude(current_level="")
            .values("current_level")
            .annotate(count=Count("id"))
        )
        cefr_map = {row["current_level"]: row["count"] for row in cefr}
        cefr_distribution = [
            {"level": lvl, "count": cefr_map.get(lvl, 0)}
            for lvl in ("A1", "A2", "B1", "B2", "C1", "C2")
        ]

        # — Planning ——————————————————————————————————————————————————— #
        sessions_today = (
            Session.objects.exclude(status=Session.Status.CANCELLED)
            .filter(start__date=today)
            .count()
        )
        upcoming_qs = (
            Session.objects.exclude(status=Session.Status.CANCELLED)
            .filter(start__gte=now)
            .select_related("course", "teacher", "room")
            .order_by("start")[:5]
        )
        upcoming = [
            {
                "id": s.id,
                "start": s.start.isoformat(),
                "course": s.course.title,
                "teacher": str(s.teacher) if s.teacher else None,
                "room": s.room.name if s.room else "À distance",
            }
            for s in upcoming_qs
        ]

        return Response(
            {
                "students_total": student_counts["total"],
                "students_active": student_counts["active"],
                "prospects": student_counts["prospects"],
                "teachers_active": teachers_active,
                "enrollments_active": enrollments_active,
                "fill_rate": fill_rate,
                "revenue_month": revenue_month,
                "unpaid_total": unpaid_total,
                "overdue_count": overdue_count,
                "attendance_rate": attendance_rate,
                "absences": absences,
                "at_risk_count": at_risk_count,
                "sessions_today": sessions_today,
                "cefr_distribution": cefr_distribution,
                "upcoming_sessions": upcoming,
            }
        )

    @staticmethod
    def _fill_rate(Course, Enrollment) -> float:
        courses = Course.objects.filter(is_active=True).annotate(
            active_enrollments=Count(
                "enrollments",
                filter=Q(enrollments__status=Enrollment.Status.ACTIVE),
            )
        )
        ratios = [
            min(c.active_enrollments / c.capacity_max, 1.0)
            for c in courses
            if c.capacity_max
        ]
        if not ratios:
            return 0.0
        return round(sum(ratios) / len(ratios) * 100, 1)

    @staticmethod
    def _unpaid(Invoice):
        """Somme des soldes des factures émises non soldées + nb en retard."""
        unpaid = Decimal("0")
        overdue = 0
        invoices = Invoice.objects.filter(
            status=Invoice.Status.SENT
        ).prefetch_related("lines", "payments")
        for inv in invoices:
            balance = inv.balance
            if balance > 0:
                unpaid += balance
                if inv.is_overdue:
                    overdue += 1
        return unpaid, overdue

    @staticmethod
    def _attendance(Attendance):
        counts = Attendance.objects.aggregate(
            total=Count("id"),
            present=Count(
                "id",
                filter=Q(
                    status__in=(
                        Attendance.Status.PRESENT,
                        Attendance.Status.LATE,
                    )
                ),
            ),
            absent=Count("id", filter=Q(status=Attendance.Status.ABSENT)),
        )
        total = counts["total"] or 0
        rate = round(counts["present"] / total * 100, 1) if total else 0.0
        return rate, counts["absent"] or 0

    @staticmethod
    def _at_risk_count(Attendance, Enrollment) -> int:
        """Nombre de couples (apprenant, cours) au seuil d'absences (§ 3.6)."""
        from institute.models import InstituteSettings

        threshold = InstituteSettings.load().absence_threshold or 3
        return (
            Attendance.objects.filter(status=Attendance.Status.ABSENT)
            .values("student_id", "session__course_id")
            .annotate(n=Count("id"))
            .filter(n__gte=threshold)
            .count()
        )
