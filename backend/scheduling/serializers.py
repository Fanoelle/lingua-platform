"""Serializers DRF pour l'app `scheduling`."""

from rest_framework import serializers

from .models import Attendance, Enrollment, Session
from .services import hard_conflicts


class EnrollmentSerializer(serializers.ModelSerializer):
    """Représentation d'une inscription (lecture/écriture)."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    status_display = serializers.CharField(
        source="get_status_display", read_only=True
    )
    pricing_mode_display = serializers.CharField(
        source="get_pricing_mode_display", read_only=True
    )

    class Meta:
        model = Enrollment
        fields = (
            "id",
            "student",
            "student_name",
            "course",
            "course_title",
            "status",
            "status_display",
            "pricing_mode",
            "pricing_mode_display",
            "discount_percent",
            "scholarship",
            "enrolled_at",
            "notes",
        )
        read_only_fields = ("id", "enrolled_at")

    def validate_discount_percent(self, value):
        if not (0 <= value <= 100):
            raise serializers.ValidationError(
                "La réduction doit être comprise entre 0 et 100."
            )
        return value


class AttendanceSerializer(serializers.ModelSerializer):
    """Représentation d'une présence (lecture/écriture)."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)
    status_display = serializers.CharField(
        source="get_status_display", read_only=True
    )

    class Meta:
        model = Attendance
        fields = (
            "id",
            "session",
            "student",
            "student_name",
            "status",
            "status_display",
            "recorded_at",
        )
        read_only_fields = ("id", "recorded_at")


class SessionSerializer(serializers.ModelSerializer):
    """Représentation d'une séance, avec libellés résolus et garde anti-conflit.

    Les conflits *bloquants* (salle, enseignant déjà réservés sur la fenêtre)
    sont refusés en validation. Les conflits *apprenant* sont signalés ailleurs
    (action ``check-conflicts`` et feed calendrier) sans bloquer.
    """

    course_title = serializers.CharField(source="course.title", read_only=True)
    language_name = serializers.CharField(
        source="course.language.name", read_only=True
    )
    level = serializers.CharField(source="course.level", read_only=True)
    teacher_name = serializers.CharField(
        source="teacher.__str__", read_only=True, default=None
    )
    room_name = serializers.CharField(
        source="room.name", read_only=True, default=None
    )
    status_display = serializers.CharField(
        source="get_status_display", read_only=True
    )
    duration_hours = serializers.FloatField(read_only=True)

    class Meta:
        model = Session
        fields = (
            "id",
            "course",
            "course_title",
            "language_name",
            "level",
            "teacher",
            "teacher_name",
            "room",
            "room_name",
            "start",
            "end",
            "status",
            "status_display",
            "duration_hours",
            "notes",
        )
        read_only_fields = ("id",)

    def validate(self, attrs):
        # Fusion des valeurs entrantes avec l'instance (gère le PATCH partiel).
        def merged(field):
            if field in attrs:
                return attrs[field]
            return getattr(self.instance, field, None)

        start = merged("start")
        end = merged("end")
        if start and end and end <= start:
            raise serializers.ValidationError(
                {"end": "La fin doit être postérieure au début."}
            )

        # Extrait l'identifiant d'une FK qu'elle soit une instance ou déjà un id.
        def pk_of(value):
            if value is None:
                return None
            return getattr(value, "pk", value)

        # Séance transitoire pour la détection de conflits bloquants.
        candidate = Session(
            course_id=pk_of(merged("course")),
            teacher_id=pk_of(merged("teacher")),
            room_id=pk_of(merged("room")),
            start=start,
            end=end,
            status=merged("status") or Session.Status.PLANNED,
        )
        if candidate.status != Session.Status.CANCELLED:
            conflicts = hard_conflicts(
                candidate, exclude_pk=getattr(self.instance, "pk", None)
            )
            errors = {}
            if conflicts["room"]:
                labels = ", ".join(str(s) for s in conflicts["room"])
                errors["room"] = (
                    f"Salle déjà réservée sur ce créneau : {labels}."
                )
            if conflicts["teacher"]:
                labels = ", ".join(str(s) for s in conflicts["teacher"])
                errors["teacher"] = (
                    f"Enseignant déjà affecté sur ce créneau : {labels}."
                )
            if errors:
                raise serializers.ValidationError(errors)
        return attrs


class SessionCalendarSerializer(SessionSerializer):
    """Variante calendrier : ajoute les drapeaux de conflit calculés en mémoire."""

    room_conflict = serializers.BooleanField(read_only=True, default=False)
    teacher_conflict = serializers.BooleanField(read_only=True, default=False)
    student_conflict = serializers.BooleanField(read_only=True, default=False)

    class Meta(SessionSerializer.Meta):
        fields = SessionSerializer.Meta.fields + (
            "room_conflict",
            "teacher_conflict",
            "student_conflict",
        )
