"""Enregistrement des modèles de `billing` dans l'admin Django."""

from django.contrib import admin

from .models import Invoice, InvoiceLine, Payment, Tariff


@admin.register(Tariff)
class TariffAdmin(admin.ModelAdmin):
    list_display = ("name", "mode", "amount", "language", "is_active")
    list_filter = ("mode", "is_active")
    search_fields = ("name",)


class InvoiceLineInline(admin.TabularInline):
    model = InvoiceLine
    extra = 1


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "student", "issue_date", "due_date", "status")
    list_filter = ("status",)
    search_fields = ("number", "student__first_name", "student__last_name")
    date_hierarchy = "issue_date"
    readonly_fields = ("number", "created_at")
    inlines = (InvoiceLineInline, PaymentInline)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("invoice", "amount", "method", "received_at")
    list_filter = ("method",)
    search_fields = ("invoice__number", "reference")
