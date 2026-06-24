"""Serializers DRF pour l'app `accounts`."""

from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Représentation publique d'un utilisateur (lecture/écriture admin).

    Expose en lecture l'identifiant de la fiche métier rattachée (``student_id``
    pour un apprenant, ``teacher_id`` pour un enseignant), afin que le portail
    puisse construire les vues personnelles (« mon planning », « mes cours »…).
    """

    role_display = serializers.CharField(source="get_role_display", read_only=True)
    student_id = serializers.SerializerMethodField()
    teacher_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "role_display",
            "phone",
            "student_id",
            "teacher_id",
            "is_active",
            "is_staff",
            "date_joined",
        )
        read_only_fields = ("id", "date_joined", "is_staff")

    def get_student_id(self, obj):
        # FK (et non OneToOne) : l'accesseur inverse est un manager.
        student = obj.student_profiles.first()
        return student.id if student else None

    def get_teacher_id(self, obj):
        teacher = obj.teacher_profiles.first()
        return teacher.id if teacher else None
