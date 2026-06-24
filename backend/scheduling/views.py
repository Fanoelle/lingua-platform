"""Vues DRF de l'app `scheduling` : inscriptions, séances (planning), présences."""

from django.db.models import Count
from django.utils.dateparse import parse_datetime
from rest_framework import status as http_status
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import RoleBasedPermission
from accounts.scoping import (
    is_management,
    scope_attendances,
    scope_enrollments,
    scope_sessions,
)
from courses.models import Course

from .models import Attendance, Enrollment, Session
from .serializers import (
    AttendanceSerializer,
    EnrollmentSerializer,
    SessionCalendarSerializer,
    SessionSerializer,
)
from .services import annotate_conflicts, detect_conflicts


# Rôles métier réutilisés.
_OFFICE = (User.Role.ADMIN, User.Role.STAFF)
_OFFICE_TEACHING = (User.Role.ADMIN, User.Role.STAFF, User.Role.TEACHER)
_OFFICE_DIRECTION = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)
# Lecture personnelle : l'apprenant accède en lecture à ses propres données
# (le queryset est ensuite cloisonné par utilisateur via `accounts.scoping`).
_OFFICE_DIRECTION_TEACHING_LEARNER = (
    *_OFFICE_DIRECTION,
    User.Role.TEACHER,
    User.Role.STUDENT,
)


class EnrollmentViewSet(viewsets.ModelViewSet):
    """CRUD sur les inscriptions, avec placement automatique en liste d'attente."""

    queryset = Enrollment.objects.select_related("student", "course").all()
    serializer_class = EnrollmentSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION_TEACHING_LEARNER
    write_roles = _OFFICE

    filterset_fields = ("status", "course", "student", "pricing_mode")
    search_fields = ("student__first_name", "student__last_name", "course__title")
    ordering_fields = ("enrolled_at", "id")
    ordering = ("-enrolled_at",)

    def get_queryset(self):
        """Cloisonne par utilisateur : enseignant → ses cours, apprenant → ses
        inscriptions (§ 4)."""
        return scope_enrollments(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        """Place l'inscription en liste d'attente si le cours est complet (§ 3.5)."""
        course = serializer.validated_data["course"]
        requested = serializer.validated_data.get(
            "status", Enrollment.Status.ACTIVE
        )
        if requested == Enrollment.Status.ACTIVE and _course_is_full(course):
            serializer.save(status=Enrollment.Status.WAITLIST)
        else:
            serializer.save()


def _course_is_full(course: Course) -> bool:
    active = Enrollment.objects.filter(
        course=course, status=Enrollment.Status.ACTIVE
    ).count()
    return active >= course.capacity_max


class SessionViewSet(viewsets.ModelViewSet):
    """CRUD sur les séances (planning) + feed calendrier + contrôle des conflits."""

    queryset = Session.objects.select_related(
        "course", "course__language", "teacher", "room"
    ).all()
    serializer_class = SessionSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = _OFFICE

    filterset_fields = ("course", "teacher", "room", "status")
    search_fields = ("course__title", "notes")
    ordering_fields = ("start", "end", "id")
    ordering = ("start",)

    def get_queryset(self):
        """Cloisonne par utilisateur : enseignant → ses séances, apprenant →
        les séances de ses cours (§ 3.2/3.7). Le feed calendrier et les actions
        de détail héritent de ce filtrage."""
        return scope_sessions(super().get_queryset(), self.request.user)

    @action(detail=False, methods=["get"])
    def calendar(self, request):
        """Feed calendrier : séances d'une fenêtre [from, to], conflits annotés.

        Paramètres `from` / `to` au format ISO 8601. Réponse non paginée
        (la fenêtre est bornée) avec drapeaux ``room_conflict`` /
        ``teacher_conflict`` calculés en mémoire.
        """
        qs = self.filter_queryset(self.get_queryset())
        date_from = parse_datetime(request.query_params.get("from", ""))
        date_to = parse_datetime(request.query_params.get("to", ""))
        if date_from:
            qs = qs.filter(end__gt=date_from)
        if date_to:
            qs = qs.filter(start__lt=date_to)

        sessions = list(qs)
        annotate_conflicts(sessions)
        serializer = SessionCalendarSerializer(sessions, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["post"], url_path="check-conflicts")
    def check_conflicts(self, request):
        """Évalue les conflits d'une séance candidate sans la créer (§ 3.4)."""
        data = request.data
        candidate = Session(
            course_id=data.get("course"),
            teacher_id=data.get("teacher") or None,
            room_id=data.get("room") or None,
            start=parse_datetime(data.get("start", "")),
            end=parse_datetime(data.get("end", "")),
            status=data.get("status") or Session.Status.PLANNED,
        )
        if not (candidate.start and candidate.end):
            return Response(
                {"detail": "Champs 'start' et 'end' (ISO 8601) requis."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )
        exclude_pk = data.get("id")
        return Response(detect_conflicts(candidate, exclude_pk=exclude_pk))

    @action(detail=True, methods=["get"])
    def conflicts(self, request, pk=None):
        """Conflits détaillés (salle, enseignant, apprenant) d'une séance existante."""
        session = self.get_object()
        return Response(detect_conflicts(session))


class AttendanceViewSet(viewsets.ModelViewSet):
    """CRUD sur les présences (saisie par le secrétariat ou l'enseignant)."""

    queryset = Attendance.objects.select_related("session", "student").all()
    serializer_class = AttendanceSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION_TEACHING_LEARNER
    write_roles = _OFFICE_TEACHING

    filterset_fields = ("session", "student", "status")
    ordering_fields = ("recorded_at", "id")

    def get_queryset(self):
        """Cloisonne par utilisateur : enseignant → les présences de ses
        séances, apprenant → les siennes (§ 3.6)."""
        return scope_attendances(super().get_queryset(), self.request.user)

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)

    def perform_update(self, serializer):
        serializer.save(recorded_by=self.request.user)

    @action(detail=False, methods=["get"], url_path="for-session/(?P<session_id>[^/.]+)")
    def for_session(self, request, session_id=None):
        """Feuille de présence d'une séance : un enregistrement par inscrit actif.

        Fusionne les présences déjà saisies avec les apprenants inscrits (actifs)
        au cours, afin que l'interface affiche la liste complète à pointer.
        """
        # Cloisonnement : on ne sert la feuille que pour une séance que
        # l'utilisateur a le droit de voir (un enseignant ne peut pas pointer
        # la séance d'un collègue).
        visible_sessions = scope_sessions(
            Session.objects.select_related("course"), request.user
        )
        session = visible_sessions.filter(pk=session_id).first()
        if session is None:
            return Response(
                {"detail": "Séance introuvable."},
                status=http_status.HTTP_404_NOT_FOUND,
            )

        existing = {
            a.student_id: a
            for a in Attendance.objects.filter(session=session).select_related(
                "student"
            )
        }
        enrolled = Enrollment.objects.filter(
            course=session.course, status=Enrollment.Status.ACTIVE
        ).select_related("student")

        rows = []
        for enr in enrolled:
            att = existing.pop(enr.student_id, None)
            if att is not None:
                rows.append(AttendanceSerializer(att).data)
            else:
                rows.append(
                    {
                        "id": None,
                        "session": session.id,
                        "student": enr.student_id,
                        "student_name": str(enr.student),
                        "status": None,
                        "status_display": None,
                        "recorded_at": None,
                    }
                )
        # Présences saisies pour des apprenants non (plus) inscrits actifs.
        for att in existing.values():
            rows.append(AttendanceSerializer(att).data)
        return Response(rows)


class AttendanceAlertsView(APIView):
    """Alertes d'absentéisme (§ 3.6) — `GET /api/attendance-alerts/`.

    Renvoie les couples (apprenant, cours) dont le nombre d'absences non
    justifiées atteint le seuil configuré dans les paramètres de l'institut.
    Destiné au secrétariat (suivi) ; lisible aussi par la direction et
    l'enseignant.
    """

    permission_classes = (RoleBasedPermission,)
    read_roles = (*_OFFICE_DIRECTION, User.Role.TEACHER)

    def get(self, request):
        from institute.models import InstituteSettings
        from students.models import Student
        from courses.models import Course

        threshold = InstituteSettings.load().absence_threshold or 3
        rows = (
            Attendance.objects.filter(status=Attendance.Status.ABSENT)
            .values("student_id", "session__course_id")
            .annotate(absences=Count("id"))
            .filter(absences__gte=threshold)
            .order_by("-absences")
        )

        student_ids = {r["student_id"] for r in rows}
        course_ids = {r["session__course_id"] for r in rows}
        students = {s.id: str(s) for s in Student.objects.filter(id__in=student_ids)}
        courses = {c.id: c.title for c in Course.objects.filter(id__in=course_ids)}

        return Response(
            {
                "threshold": threshold,
                "alerts": [
                    {
                        "student_id": r["student_id"],
                        "student": students.get(r["student_id"], "—"),
                        "course_id": r["session__course_id"],
                        "course": courses.get(r["session__course_id"], "—"),
                        "absences": r["absences"],
                    }
                    for r in rows
                ],
            }
        )
