"""Serializers DRF pour l'app `languages`."""

from rest_framework import serializers

from .models import Language


class LanguageSerializer(serializers.ModelSerializer):
    """Représentation d'une langue (lecture/écriture)."""

    class Meta:
        model = Language
        fields = ("id", "name", "code", "is_active")
        read_only_fields = ("id",)
