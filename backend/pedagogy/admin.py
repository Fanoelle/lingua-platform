"""Enregistrement des modèles de `pedagogy` dans l'admin Django."""

from django.contrib import admin

from .models import (
    Certificate,
    Evaluation,
    EvaluationResult,
    LevelChange,
    SkillAssessment,
)


@admin.register(Evaluation)
class EvaluationAdmin(admin.ModelAdmin):
    list_display = ("title", "course", "kind", "date", "max_score")
    list_filter = ("kind", "course")
    search_fields = ("title", "course__title")
    date_hierarchy = "date"


@admin.register(EvaluationResult)
class EvaluationResultAdmin(admin.ModelAdmin):
    list_display = ("evaluation", "student", "score", "recorded_at")
    list_filter = ("evaluation__kind",)
    search_fields = ("student__first_name", "student__last_name", "evaluation__title")
    readonly_fields = ("recorded_at",)


@admin.register(SkillAssessment)
class SkillAssessmentAdmin(admin.ModelAdmin):
    list_display = ("student", "skill", "level", "date")
    list_filter = ("skill", "level")
    search_fields = ("student__first_name", "student__last_name")
    date_hierarchy = "date"


@admin.register(LevelChange)
class LevelChangeAdmin(admin.ModelAdmin):
    list_display = ("student", "from_level", "to_level", "date")
    list_filter = ("to_level",)
    search_fields = ("student__first_name", "student__last_name")
    date_hierarchy = "date"


@admin.register(Certificate)
class CertificateAdmin(admin.ModelAdmin):
    list_display = ("reference", "student", "kind", "level", "issue_date")
    list_filter = ("kind", "level")
    search_fields = ("reference", "student__first_name", "student__last_name")
    readonly_fields = ("created_at",)
