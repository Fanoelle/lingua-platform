"""Vues DRF de l'app `billing` : tarifs, factures, encaissements, relevés d'heures."""

from collections import defaultdict
from decimal import Decimal

from django.utils.dateparse import parse_date
from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import RoleBasedPermission
from scheduling.models import Session

from .models import Invoice, Payment, Tariff
from .serializers import (
    InvoiceSerializer,
    PaymentSerializer,
    TariffSerializer,
)

_OFFICE = (User.Role.ADMIN, User.Role.STAFF)
_OFFICE_DIRECTION = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)


class TariffViewSet(viewsets.ModelViewSet):
    """CRUD sur la grille tarifaire."""

    queryset = Tariff.objects.select_related("language").all()
    serializer_class = TariffSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = "all"
    write_roles = _OFFICE

    filterset_fields = ("mode", "is_active", "language")
    search_fields = ("name",)
    ordering_fields = ("name", "amount", "id")
    ordering = ("name",)


class InvoiceViewSet(viewsets.ModelViewSet):
    """CRUD sur les factures (lignes imbriquées, montants calculés)."""

    queryset = (
        Invoice.objects.select_related("student")
        .prefetch_related("lines", "payments")
        .all()
    )
    serializer_class = InvoiceSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION
    write_roles = _OFFICE

    filterset_fields = ("status", "student")
    search_fields = ("number", "student__first_name", "student__last_name")
    ordering_fields = ("issue_date", "due_date", "id")
    ordering = ("-issue_date", "-id")


class PaymentViewSet(viewsets.ModelViewSet):
    """CRUD sur les encaissements ; recalcule le statut de la facture liée."""

    queryset = Payment.objects.select_related("invoice").all()
    serializer_class = PaymentSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION
    write_roles = _OFFICE

    filterset_fields = ("invoice", "method")
    ordering_fields = ("received_at", "id")
    ordering = ("-received_at", "-id")

    def perform_create(self, serializer):
        payment = serializer.save()
        payment.invoice.recompute_status()

    def perform_update(self, serializer):
        payment = serializer.save()
        payment.invoice.recompute_status()

    def perform_destroy(self, instance):
        invoice = instance.invoice
        instance.delete()
        invoice.recompute_status()


class TeacherHoursView(APIView):
    """Relevé d'heures des enseignants (§ 3.8) — base de calcul de la rémunération.

    `GET /api/billing/teacher-hours/?from=YYYY-MM-DD&to=YYYY-MM-DD`
    Agrège les séances non annulées de la fenêtre par enseignant.
    """

    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION

    def get(self, request):
        sessions = (
            Session.objects.exclude(status=Session.Status.CANCELLED)
            .exclude(teacher__isnull=True)
            .select_related("teacher")
        )
        date_from = parse_date(request.query_params.get("from", "") or "")
        date_to = parse_date(request.query_params.get("to", "") or "")
        if date_from:
            sessions = sessions.filter(start__date__gte=date_from)
        if date_to:
            sessions = sessions.filter(start__date__lte=date_to)

        agg: dict[int, dict] = defaultdict(
            lambda: {"hours": 0.0, "count": 0, "teacher": None, "rate": Decimal("0")}
        )
        for s in sessions:
            row = agg[s.teacher_id]
            row["teacher"] = s.teacher
            row["rate"] = s.teacher.hourly_rate or Decimal("0")
            row["hours"] += s.duration_hours
            row["count"] += 1

        result = []
        for teacher_id, row in agg.items():
            hours = round(row["hours"], 2)
            rate = Decimal(str(row["rate"]))
            amount = (Decimal(str(hours)) * rate).quantize(Decimal("0.01"))
            result.append(
                {
                    "teacher_id": teacher_id,
                    "teacher": str(row["teacher"]),
                    "sessions_count": row["count"],
                    "total_hours": hours,
                    "hourly_rate": str(rate),
                    "amount": str(amount),
                }
            )
        result.sort(key=lambda r: r["teacher"])
        return Response(result)
