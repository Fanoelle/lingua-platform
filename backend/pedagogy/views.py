"""Vues DRF de l'app `pedagogy` : évaluations, progression, attestations (§ 3.7)."""

from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action

from accounts.models import User
from accounts.permissions import RoleBasedPermission
from accounts.scoping import (
    scope_evaluation_results,
    scope_evaluations,
    scope_student_records,
)

from .models import (
    Certificate,
    Evaluation,
    EvaluationResult,
    LevelChange,
    SkillAssessment,
)
from .serializers import (
    CertificateSerializer,
    EvaluationResultSerializer,
    EvaluationSerializer,
    LevelChangeSerializer,
    SkillAssessmentSerializer,
)
from .services import certificate_filename, render_certificate_pdf

# Rôles métier réutilisés (cf. scheduling.views).
_OFFICE = (User.Role.ADMIN, User.Role.STAFF)
_OFFICE_TEACHING = (User.Role.ADMIN, User.Role.STAFF, User.Role.TEACHER)
_OFFICE_DIRECTION = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)
# Lecture personnelle : direction + équipe pédagogique + apprenant (queryset
# ensuite cloisonné par utilisateur via `accounts.scoping`).
_READ_ALL_BUSINESS = (
    *_OFFICE_DIRECTION,
    User.Role.TEACHER,
    User.Role.STUDENT,
)


class EvaluationViewSet(viewsets.ModelViewSet):
    """CRUD sur les évaluations (épreuves). Saisie ouverte à l'équipe pédagogique."""

    queryset = (
        Evaluation.objects.select_related("course")
        .prefetch_related("results", "results__student")
        .all()
    )
    serializer_class = EvaluationSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _READ_ALL_BUSINESS
    write_roles = _OFFICE_TEACHING

    filterset_fields = ("course", "kind", "date")
    search_fields = ("title", "course__title")
    ordering_fields = ("date", "id")
    ordering = ("-date", "-id")

    def get_queryset(self):
        return scope_evaluations(super().get_queryset(), self.request.user)


class EvaluationResultViewSet(viewsets.ModelViewSet):
    """CRUD sur les résultats d'évaluation (notes des apprenants)."""

    queryset = EvaluationResult.objects.select_related(
        "evaluation", "evaluation__course", "student"
    ).all()
    serializer_class = EvaluationResultSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _READ_ALL_BUSINESS
    write_roles = _OFFICE_TEACHING

    filterset_fields = ("evaluation", "student")
    search_fields = ("student__first_name", "student__last_name")
    ordering_fields = ("recorded_at", "score", "id")

    def get_queryset(self):
        return scope_evaluation_results(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class SkillAssessmentViewSet(viewsets.ModelViewSet):
    """CRUD sur les évaluations de compétence (progression par compétence)."""

    queryset = SkillAssessment.objects.select_related("student").all()
    serializer_class = SkillAssessmentSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _READ_ALL_BUSINESS
    write_roles = _OFFICE_TEACHING

    filterset_fields = ("student", "skill", "level")
    ordering_fields = ("date", "id")
    ordering = ("-date", "-id")

    def get_queryset(self):
        return scope_student_records(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        serializer.save(assessed_by=self.request.user)


class LevelChangeViewSet(viewsets.ModelViewSet):
    """CRUD sur les passages de niveau CECRL (historisés).

    À la création, le ``current_level`` de la fiche apprenant est mis à jour
    pour refléter le nouveau niveau acté (§ 3.7)."""

    queryset = LevelChange.objects.select_related("student").all()
    serializer_class = LevelChangeSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _READ_ALL_BUSINESS
    write_roles = _OFFICE_TEACHING

    filterset_fields = ("student", "to_level")
    ordering_fields = ("date", "id")
    ordering = ("-date", "-id")

    def get_queryset(self):
        return scope_student_records(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        change = serializer.save(recorded_by=self.request.user)
        # Synchronise le niveau courant de l'apprenant avec le passage acté.
        student = change.student
        student.current_level = change.to_level
        student.save(update_fields=["current_level"])


class CertificateViewSet(viewsets.ModelViewSet):
    """CRUD sur les attestations / certificats (§ 3.7).

    Délivrance réservée au secrétariat / administration ; la référence unique
    est générée côté serveur. Le rendu PDF est exposé séparément."""

    queryset = Certificate.objects.select_related("student", "course").all()
    serializer_class = CertificateSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _READ_ALL_BUSINESS
    write_roles = _OFFICE

    filterset_fields = ("student", "course", "kind", "level")
    search_fields = ("reference", "student__first_name", "student__last_name")
    ordering_fields = ("issue_date", "id")
    ordering = ("-issue_date", "-id")

    def get_queryset(self):
        return scope_student_records(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        serializer.save(
            reference=_next_certificate_reference(),
            issued_by=self.request.user,
        )

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        """`GET /api/certificates/<id>/pdf/` — télécharge le document PDF.

        Le queryset étant cloisonné, un apprenant ne peut télécharger que ses
        propres attestations."""
        certificate = self.get_object()
        content = render_certificate_pdf(certificate)
        response = HttpResponse(content, content_type="application/pdf")
        filename = certificate_filename(certificate)
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response


def _next_certificate_reference() -> str:
    """Génère une référence d'attestation unique : ``ATT-AAAA-NNNN``."""
    year = timezone.localdate().year
    prefix = f"ATT-{year}-"
    last = (
        Certificate.objects.filter(reference__startswith=prefix)
        .order_by("-reference")
        .values_list("reference", flat=True)
        .first()
    )
    seq = 1
    if last:
        try:
            seq = int(last.rsplit("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = Certificate.objects.filter(reference__startswith=prefix).count() + 1
    return f"{prefix}{seq:04d}"
