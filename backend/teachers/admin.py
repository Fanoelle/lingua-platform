"""Enregistrement du modèle Teacher dans l'admin Django."""

from django.contrib import admin

from .models import Teacher


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = ("last_name", "first_name", "email", "hourly_rate", "is_active")
    list_filter = ("is_active", "languages")
    search_fields = ("first_name", "last_name", "email", "phone", "qualifications")
    ordering = ("last_name", "first_name")
    filter_horizontal = ("languages",)
