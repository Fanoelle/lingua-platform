"""Serializers DRF pour l'app `courses`."""

from rest_framework import serializers

from .models import Course


class CourseSerializer(serializers.ModelSerializer):
    """Représentation d'un cours (lecture/écriture)."""

    language_name = serializers.CharField(source="language.name", read_only=True)
    level_display = serializers.CharField(source="get_level_display", read_only=True)
    course_type_display = serializers.CharField(
        source="get_course_type_display", read_only=True
    )

    class Meta:
        model = Course
        fields = (
            "id",
            "title",
            "language",
            "language_name",
            "level",
            "level_display",
            "course_type",
            "course_type_display",
            "capacity_min",
            "capacity_max",
            "description",
            "is_active",
        )
        read_only_fields = ("id",)

    def validate(self, attrs):
        """Reprend la validation capacity_min <= capacity_max au niveau API."""
        # On combine les valeurs entrantes avec l'instance existante (PATCH).
        capacity_min = attrs.get(
            "capacity_min", getattr(self.instance, "capacity_min", None)
        )
        capacity_max = attrs.get(
            "capacity_max", getattr(self.instance, "capacity_max", None)
        )
        if (
            capacity_min is not None
            and capacity_max is not None
            and capacity_min > capacity_max
        ):
            raise serializers.ValidationError(
                {
                    "capacity_min": (
                        "La capacité minimale ne peut être supérieure à la "
                        "capacité maximale."
                    )
                }
            )
        return attrs
