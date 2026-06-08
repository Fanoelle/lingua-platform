"""Serializers DRF pour l'app `teachers`."""

from rest_framework import serializers

from languages.models import Language

from .models import Teacher


class TeacherSerializer(serializers.ModelSerializer):
    """Représentation d'un enseignant (lecture/écriture)."""

    languages = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Language.objects.all(), required=False
    )
    languages_display = serializers.StringRelatedField(
        many=True, source="languages", read_only=True
    )

    class Meta:
        model = Teacher
        fields = (
            "id",
            "user",
            "first_name",
            "last_name",
            "email",
            "phone",
            "languages",
            "languages_display",
            "qualifications",
            "hourly_rate",
            "is_active",
        )
        read_only_fields = ("id",)
