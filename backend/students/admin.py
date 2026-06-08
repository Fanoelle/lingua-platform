"""Enregistrement du modèle Student dans l'admin Django."""

from django.contrib import admin

from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = (
        "last_name",
        "first_name",
        "email",
        "status",
        "current_level",
        "created_at",
    )
    list_filter = ("status", "current_level", "native_language")
    search_fields = ("first_name", "last_name", "email", "phone")
    ordering = ("last_name", "first_name")
    readonly_fields = ("created_at",)
