"""Vues DRF de l'app `billing` : tarifs, factures, encaissements, relevés d'heures."""

from collections import defaultdict
from decimal import Decimal

from django.http import HttpResponse
from django.utils.dateparse import parse_date
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import RoleBasedPermission
from accounts.scoping import scope_invoices, scope_payments
from scheduling.models import Session

from .models import Invoice, Payment, Tariff
from .serializers import (
    InvoiceSerializer,
    PaymentSerializer,
    TariffSerializer,
)
from .exports import invoices_csv, teacher_hours_csv
from .services import (
    invoice_filename,
    render_invoice_pdf,
    render_receipt_pdf,
    render_reminder_pdf,
)

def _overdue_queryset(qs):
    """Restreint aux factures émises, échues et non soldées.

    Le total des lignes et le total encaissé sont calculés par sous-requêtes
    indépendantes (deux relations multivaluées ⇒ pas d'agrégat joint, qui
    fausserait les sommes par produit cartésien)."""
    from django.db.models import (
        DecimalField,
        F,
        OuterRef,
        Subquery,
        Sum,
        Value,
    )
    from django.db.models.functions import Coalesce
    from django.utils import timezone

    money = DecimalField(max_digits=12, decimal_places=2)
    zero = Value(0, output_field=money)

    lines_total = (
        Invoice.objects.filter(pk=OuterRef("pk"))
        .annotate(t=Sum(F("lines__quantity") * F("lines__unit_price")))
        .values("t")[:1]
    )
    paid_total = (
        Invoice.objects.filter(pk=OuterRef("pk"))
        .annotate(p=Sum("payments__amount"))
        .values("p")[:1]
    )
    return (
        qs.filter(status=Invoice.Status.SENT, due_date__lt=timezone.localdate())
        .annotate(
            _total=Coalesce(Subquery(lines_total, output_field=money), zero),
            _paid=Coalesce(Subquery(paid_total, output_field=money), zero),
        )
        .filter(_total__gt=F("_paid"))
    )


_OFFICE = (User.Role.ADMIN, User.Role.STAFF)
_OFFICE_DIRECTION = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)
# Lecture personnelle : l'apprenant consulte ses propres factures/paiements
# (§ 3.8) ; le queryset est ensuite cloisonné par utilisateur.
_OFFICE_DIRECTION_LEARNER = (*_OFFICE_DIRECTION, User.Role.STUDENT)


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
    read_roles = _OFFICE_DIRECTION_LEARNER
    write_roles = _OFFICE

    filterset_fields = ("status", "student")
    search_fields = ("number", "student__first_name", "student__last_name")
    ordering_fields = ("issue_date", "due_date", "id")
    ordering = ("-issue_date", "-id")

    def get_queryset(self):
        """Cloisonne par utilisateur : l'apprenant ne voit que ses factures.

        Filtre optionnel ``?overdue=1`` : ne renvoie que les factures émises,
        échues et non soldées (§ 3.8)."""
        qs = scope_invoices(super().get_queryset(), self.request.user)
        if self.request.query_params.get("overdue") in ("1", "true"):
            qs = _overdue_queryset(qs)
        return qs

    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        """`GET /api/invoices/<id>/pdf/` — facture au format PDF imprimable."""
        invoice = self.get_object()
        content = render_invoice_pdf(invoice)
        response = HttpResponse(content, content_type="application/pdf")
        filename = invoice_filename(invoice, "facture")
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response

    @action(detail=True, methods=["get"])
    def receipt(self, request, pk=None):
        """`GET /api/invoices/<id>/receipt/` — reçu des encaissements (PDF)."""
        invoice = self.get_object()
        content = render_receipt_pdf(invoice)
        response = HttpResponse(content, content_type="application/pdf")
        filename = invoice_filename(invoice, "recu")
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response

    @action(detail=True, methods=["get"])
    def reminder(self, request, pk=None):
        """`GET /api/invoices/<id>/reminder/` — lettre de relance (PDF) pour une
        facture impayée échue (§ 3.8)."""
        invoice = self.get_object()
        content = render_reminder_pdf(invoice)
        response = HttpResponse(content, content_type="application/pdf")
        filename = invoice_filename(invoice, "relance")
        response["Content-Disposition"] = f'inline; filename="{filename}"'
        return response

    @action(detail=False, methods=["get"])
    def csv(self, request):
        """`GET /api/invoices/csv/` — export tableur des factures (filtres pris
        en compte). Réservé au pilotage / back-office par le RBAC du ViewSet."""
        invoices = self.filter_queryset(self.get_queryset())
        content = invoices_csv(invoices)
        response = HttpResponse(content, content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="factures.csv"'
        return response


class PaymentViewSet(viewsets.ModelViewSet):
    """CRUD sur les encaissements ; recalcule le statut de la facture liée."""

    queryset = Payment.objects.select_related("invoice").all()
    serializer_class = PaymentSerializer
    permission_classes = (RoleBasedPermission,)
    read_roles = _OFFICE_DIRECTION_LEARNER
    write_roles = _OFFICE

    filterset_fields = ("invoice", "method")
    ordering_fields = ("received_at", "id")
    ordering = ("-received_at", "-id")

    def get_queryset(self):
        """Cloisonne par utilisateur : l'apprenant ne voit que les
        encaissements de ses propres factures."""
        return scope_payments(super().get_queryset(), self.request.user)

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

        if request.query_params.get("export") == "csv":
            content = teacher_hours_csv(result)
            response = HttpResponse(content, content_type="text/csv; charset=utf-8")
            response["Content-Disposition"] = (
                'attachment; filename="releve-heures.csv"'
            )
            return response
        return Response(result)
