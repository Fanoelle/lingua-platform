"""Enregistrement des modèles de `institute` dans l'admin Django."""

from django.contrib import admin

from .models import InstituteSettings, Room


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ("name", "capacity", "location", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "location", "equipment")
    ordering = ("name",)


@admin.register(InstituteSettings)
class InstituteSettingsAdmin(admin.ModelAdmin):
    list_display = ("name", "currency", "invoice_prefix", "updated_at")
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        # Objet unique : interdit d'en créer un second.
        return not InstituteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
