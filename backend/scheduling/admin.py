"""Enregistrement des modèles de `scheduling` dans l'admin Django."""

from django.contrib import admin

from .models import Attendance, Enrollment, Session


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "status", "pricing_mode", "enrolled_at")
    list_filter = ("status", "pricing_mode", "scholarship")
    search_fields = ("student__first_name", "student__last_name", "course__title")
    autocomplete_fields = ()
    readonly_fields = ("enrolled_at",)


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ("course", "start", "end", "teacher", "room", "status")
    list_filter = ("status", "teacher", "room")
    search_fields = ("course__title", "notes")
    date_hierarchy = "start"
    ordering = ("start",)


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ("session", "student", "status", "recorded_at")
    list_filter = ("status",)
    search_fields = ("student__first_name", "student__last_name")
    readonly_fields = ("recorded_at",)
