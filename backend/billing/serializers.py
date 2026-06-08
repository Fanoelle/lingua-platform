"""Serializers DRF pour l'app `billing`."""

from rest_framework import serializers

from .models import Invoice, InvoiceLine, Payment, Tariff


class TariffSerializer(serializers.ModelSerializer):
    mode_display = serializers.CharField(source="get_mode_display", read_only=True)
    language_name = serializers.CharField(
        source="language.name", read_only=True, default=None
    )

    class Meta:
        model = Tariff
        fields = (
            "id",
            "name",
            "mode",
            "mode_display",
            "amount",
            "language",
            "language_name",
            "is_active",
        )
        read_only_fields = ("id",)


class InvoiceLineSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )

    class Meta:
        model = InvoiceLine
        fields = ("id", "label", "quantity", "unit_price", "line_total")
        read_only_fields = ("id", "line_total")


class PaymentSerializer(serializers.ModelSerializer):
    method_display = serializers.CharField(
        source="get_method_display", read_only=True
    )

    class Meta:
        model = Payment
        fields = (
            "id",
            "invoice",
            "amount",
            "method",
            "method_display",
            "received_at",
            "reference",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le montant doit être positif.")
        return value


class InvoiceSerializer(serializers.ModelSerializer):
    """Facture avec lignes imbriquées, montants calculés et état de règlement.

    Les lignes peuvent être créées/remplacées en une seule requête (écriture
    imbriquée). Les encaissements se gèrent via l'endpoint `/payments/`.
    """

    lines = InvoiceLineSerializer(many=True, required=False)
    payments = PaymentSerializer(many=True, read_only=True)
    student_name = serializers.CharField(source="student.__str__", read_only=True)
    status_display = serializers.CharField(
        source="get_status_display", read_only=True
    )
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_paid = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    balance = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    payment_status = serializers.CharField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = Invoice
        fields = (
            "id",
            "number",
            "student",
            "student_name",
            "enrollment",
            "issue_date",
            "due_date",
            "status",
            "status_display",
            "notes",
            "created_at",
            "lines",
            "payments",
            "total",
            "total_paid",
            "balance",
            "payment_status",
            "is_overdue",
        )
        read_only_fields = ("id", "number", "created_at")

    def create(self, validated_data):
        lines = validated_data.pop("lines", [])
        invoice = Invoice.objects.create(**validated_data)
        for line in lines:
            InvoiceLine.objects.create(invoice=invoice, **line)
        return invoice

    def update(self, instance, validated_data):
        lines = validated_data.pop("lines", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if lines is not None:
            # Remplacement intégral des lignes (édition simple côté interface).
            instance.lines.all().delete()
            for line in lines:
                InvoiceLine.objects.create(invoice=instance, **line)
        # Recalcul systématique : un changement de statut ou de lignes peut
        # rendre le couple statut/solde incohérent (ex. PATCH status=paid).
        instance.recompute_status()
        return instance
