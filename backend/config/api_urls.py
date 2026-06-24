"""
Routeur d'API REST de LinguaCampus (préfixe `/api/`).

Ce fichier centralise l'enregistrement des ViewSets via un `DefaultRouter` DRF
afin que l'API reste cohérente et extensible. Les apps de domaine (students,
teachers, courses, languages) viendront s'enregistrer ici en vague 2 SANS
nécessiter de refactoring : il suffira de décommenter les imports et d'ajouter
les `router.register(...)` dans la section dédiée ci-dessous.
"""

from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from accounts.views import DashboardStatsView, MeView

# --------------------------------------------------------------------------- #
# Routeur principal
# --------------------------------------------------------------------------- #
router = DefaultRouter()

# === Domaine — Phase 1 (socle) ============================================= #
from languages.views import LanguageViewSet  # noqa: E402
from courses.views import CourseViewSet  # noqa: E402
from students.views import StudentViewSet  # noqa: E402
from teachers.views import TeacherViewSet  # noqa: E402

# === Domaine — Phases 2 & 3 (exploitation & finance) ======================= #
from institute.views import RoomViewSet, InstituteSettingsView  # noqa: E402
from scheduling.views import (  # noqa: E402
    AttendanceAlertsView,
    AttendanceViewSet,
    EnrollmentViewSet,
    SessionViewSet,
)
from billing.views import (  # noqa: E402
    InvoiceViewSet,
    PaymentViewSet,
    TariffViewSet,
    TeacherHoursView,
)

# === Domaine — Phase 4 (pédagogie) ========================================= #
from pedagogy.views import (  # noqa: E402
    CertificateViewSet,
    EvaluationResultViewSet,
    EvaluationViewSet,
    LevelChangeViewSet,
    SkillAssessmentViewSet,
)

router.register(r"languages", LanguageViewSet, basename="language")
router.register(r"courses", CourseViewSet, basename="course")
router.register(r"students", StudentViewSet, basename="student")
router.register(r"teachers", TeacherViewSet, basename="teacher")

router.register(r"rooms", RoomViewSet, basename="room")
router.register(r"enrollments", EnrollmentViewSet, basename="enrollment")
router.register(r"sessions", SessionViewSet, basename="session")
router.register(r"attendances", AttendanceViewSet, basename="attendance")
router.register(r"tariffs", TariffViewSet, basename="tariff")
router.register(r"invoices", InvoiceViewSet, basename="invoice")
router.register(r"payments", PaymentViewSet, basename="payment")

# Phase 4 — pédagogie
router.register(r"evaluations", EvaluationViewSet, basename="evaluation")
router.register(
    r"evaluation-results", EvaluationResultViewSet, basename="evaluation-result"
)
router.register(
    r"skill-assessments", SkillAssessmentViewSet, basename="skill-assessment"
)
router.register(r"level-changes", LevelChangeViewSet, basename="level-change")
router.register(r"certificates", CertificateViewSet, basename="certificate")
# =========================================================================== #


# --------------------------------------------------------------------------- #
# Endpoints d'authentification (hors routeur, car ce sont des vues simples)
# --------------------------------------------------------------------------- #
auth_patterns = [
    # Obtention du couple access/refresh à partir de username + password.
    path("token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    # Rafraîchissement de l'access token à partir du refresh.
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Profil de l'utilisateur courant.
    path("me/", MeView.as_view(), name="auth_me"),
]

urlpatterns = [
    path("auth/", include(auth_patterns)),
    # Indicateurs de pilotage agrégés (§ 3.10).
    path("stats/dashboard/", DashboardStatsView.as_view(), name="stats_dashboard"),
    # Relevé d'heures des enseignants (§ 3.8).
    path(
        "billing/teacher-hours/",
        TeacherHoursView.as_view(),
        name="billing_teacher_hours",
    ),
    # Alertes d'absentéisme (§ 3.6).
    path(
        "attendance-alerts/",
        AttendanceAlertsView.as_view(),
        name="attendance_alerts",
    ),
    # Réglages globaux de l'institut (objet unique, § 2).
    path(
        "institute/settings/",
        InstituteSettingsView.as_view(),
        name="institute_settings",
    ),
    # Toutes les routes de ressources passent par le routeur DRF.
    path("", include(router.urls)),
]
