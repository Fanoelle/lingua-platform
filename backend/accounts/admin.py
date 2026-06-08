"""Enregistrement du modèle User dans l'admin Django."""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.utils.translation import gettext_lazy as _

from .models import User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    """Admin du User personnalisé : on ajoute `role` et `phone`."""

    list_display = ("username", "email", "first_name", "last_name", "role", "is_active")
    list_filter = ("role", "is_active", "is_staff", "is_superuser")
    search_fields = ("username", "email", "first_name", "last_name", "phone")

    # On insère nos champs métier dans les fieldsets hérités d'AbstractUser.
    fieldsets = DjangoUserAdmin.fieldsets + (
        (_("Informations LinguaCampus"), {"fields": ("role", "phone")}),
    )
    add_fieldsets = DjangoUserAdmin.add_fieldsets + (
        (_("Informations LinguaCampus"), {"fields": ("role", "phone", "email")}),
    )
