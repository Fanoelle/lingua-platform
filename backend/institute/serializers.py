"""Serializers DRF pour l'app `institute`."""

from rest_framework import serializers

from .models import InstituteSettings, Room


class RoomSerializer(serializers.ModelSerializer):
    """Représentation d'une salle (lecture/écriture)."""

    class Meta:
        model = Room
        fields = (
            "id",
            "name",
            "capacity",
            "equipment",
            "location",
            "is_active",
        )
        read_only_fields = ("id",)

    def validate_capacity(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "La capacité doit être d'au moins 1."
            )
        return value


class InstituteSettingsSerializer(serializers.ModelSerializer):
    """Représentation des réglages globaux de l'institut (objet unique)."""

    class Meta:
        model = InstituteSettings
        fields = (
            "id",
            "name",
            "legal_name",
            "address",
            "email",
            "phone",
            "currency",
            "invoice_prefix",
            "payment_terms_days",
            "absence_threshold",
            "updated_at",
        )
        read_only_fields = ("id", "updated_at")
