"""Serializers DRF pour l'app `students`."""

from rest_framework import serializers

from .models import Student


class StudentSerializer(serializers.ModelSerializer):
    """Représentation d'un apprenant (lecture/écriture)."""

    status_display = serializers.CharField(source="get_status_display", read_only=True)
    current_level_display = serializers.CharField(
        source="get_current_level_display", read_only=True
    )

    class Meta:
        model = Student
        fields = (
            "id",
            "user",
            "first_name",
            "last_name",
            "email",
            "phone",
            "native_language",
            "birth_date",
            "current_level",
            "current_level_display",
            "status",
            "status_display",
            "goals",
            "created_at",
        )
        read_only_fields = ("id", "created_at")
