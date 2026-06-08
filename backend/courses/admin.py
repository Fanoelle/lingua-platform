"""Enregistrement du modèle Course dans l'admin Django."""

from django.contrib import admin

from .models import Course


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "language",
        "level",
        "course_type",
        "capacity_min",
        "capacity_max",
        "is_active",
    )
    list_filter = ("language", "level", "course_type", "is_active")
    search_fields = ("title", "description")
    ordering = ("title",)
