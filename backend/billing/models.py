"""Modèles de l'app `billing` : tarifs, factures, lignes et encaissements.

Couvre la phase 3 « Finance » du cahier des charges (§ 3.8) : tarifs par formule
(à la séance, au forfait, par abonnement), production de factures et de reçus,
suivi des échéances et enregistrement des encaissements par mode de règlement.
"""

from decimal import Decimal

from django.db import IntegrityError, models, transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class Tariff(models.Model):
    """Un tarif catalogue, défini par une formule (§ 3.8)."""

    class Mode(models.TextChoices):
        SESSION = "session", _("À la séance")
        PACKAGE = "package", _("Forfait")
        SUBSCRIPTION = "subscription", _("Abonnement")

    name = models.CharField(_("intitulé"), max_length=200)
    mode = models.CharField(
        _("formule"),
        max_length=20,
        choices=Mode.choices,
        default=Mode.PACKAGE,
    )
    amount = models.DecimalField(
        _("montant"),
        max_digits=10,
        decimal_places=2,
        default=0,
    )
    language = models.ForeignKey(
        "languages.Language",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tariffs",
        verbose_name=_("langue"),
        help_text=_("Langue concernée (laisser vide pour un tarif générique)."),
    )
    is_active = models.BooleanField(_("actif"), default=True)

    class Meta:
        verbose_name = _("tarif")
        verbose_name_plural = _("tarifs")
        ordering = ("name",)

    def __str__(self) -> str:
        return f"{self.name} ({self.get_mode_display()})"


class Invoice(models.Model):
    """Une facture émise pour un apprenant (§ 3.8).

    Le total est calculé à partir des lignes ; le solde tient compte des
    encaissements. Le numéro est généré automatiquement
    (``{préfixe}-{année}-{séquence}``).
    """

    class Status(models.TextChoices):
        DRAFT = "draft", _("Brouillon")
        SENT = "sent", _("Émise")
        PAID = "paid", _("Payée")
        CANCELLED = "cancelled", _("Annulée")

    number = models.CharField(
        _("numéro"),
        max_length=30,
        unique=True,
        blank=True,
        help_text=_("Généré automatiquement à la création."),
    )
    student = models.ForeignKey(
        "students.Student",
        on_delete=models.PROTECT,
        related_name="invoices",
        verbose_name=_("apprenant"),
    )
    enrollment = models.ForeignKey(
        "scheduling.Enrollment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invoices",
        verbose_name=_("inscription liée"),
    )
    issue_date = models.DateField(_("date d'émission"), default=timezone.localdate)
    due_date = models.DateField(_("échéance"))
    status = models.CharField(
        _("statut"),
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    notes = models.TextField(_("remarques"), blank=True)
    created_at = models.DateTimeField(_("créée le"), auto_now_add=True)

    class Meta:
        verbose_name = _("facture")
        verbose_name_plural = _("factures")
        ordering = ("-issue_date", "-id")

    def __str__(self) -> str:
        return self.number or f"Facture #{self.pk}"

    # — Montants calculés ————————————————————————————————————————————————— #
    _CENTS = Decimal("0.01")

    @property
    def total(self) -> Decimal:
        raw = sum((line.line_total for line in self.lines.all()), Decimal("0.00"))
        return raw.quantize(self._CENTS)

    @property
    def total_paid(self) -> Decimal:
        raw = sum((p.amount for p in self.payments.all()), Decimal("0.00"))
        return raw.quantize(self._CENTS)

    @property
    def balance(self) -> Decimal:
        return (self.total - self.total_paid).quantize(self._CENTS)

    @property
    def payment_status(self) -> str:
        """État de règlement déduit (payée / partielle / impayée)."""
        total = self.total
        paid = self.total_paid
        if total > 0 and paid >= total:
            return "paid"
        if paid > 0:
            return "partial"
        return "unpaid"

    @property
    def is_overdue(self) -> bool:
        """Émise, non soldée et échéance dépassée."""
        if self.status in (self.Status.PAID, self.Status.CANCELLED, self.Status.DRAFT):
            return False
        return self.balance > 0 and self.due_date < timezone.localdate()

    # — Génération du numéro & recalcul du statut ———————————————————————— #
    def save(self, *args, **kwargs):
        if self.number:
            return super().save(*args, **kwargs)
        # Numéro généré à partir d'un compteur : en cas de course concurrente,
        # la contrainte d'unicité lève IntegrityError → on régénère et réessaie.
        last_error: IntegrityError | None = None
        for _attempt in range(5):
            self.number = self._generate_number()
            try:
                with transaction.atomic():
                    return super().save(*args, **kwargs)
            except IntegrityError as exc:
                last_error = exc
                self.number = ""
        raise last_error  # pragma: no cover - 5 collisions consécutives improbables

    def _generate_number(self) -> str:
        from institute.models import InstituteSettings

        prefix = InstituteSettings.load().invoice_prefix or "FAC"
        year = (self.issue_date or timezone.localdate()).year
        seq = (
            Invoice.objects.filter(number__startswith=f"{prefix}-{year}-").count() + 1
        )
        return f"{prefix}-{year}-{seq:04d}"

    def recompute_status(self) -> None:
        """Bascule auto entre Émise et Payée selon le solde (jamais brouillon/annulée)."""
        if self.status in (self.Status.DRAFT, self.Status.CANCELLED):
            return
        new_status = (
            self.Status.PAID
            if self.total > 0 and self.balance <= 0
            else self.Status.SENT
        )
        if new_status != self.status:
            self.status = new_status
            super().save(update_fields=["status"])


class InvoiceLine(models.Model):
    """Une ligne de facture (libellé, quantité, prix unitaire)."""

    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        related_name="lines",
        verbose_name=_("facture"),
    )
    label = models.CharField(_("désignation"), max_length=255)
    quantity = models.DecimalField(
        _("quantité"), max_digits=8, decimal_places=2, default=Decimal("1")
    )
    unit_price = models.DecimalField(
        _("prix unitaire"), max_digits=10, decimal_places=2, default=0
    )

    class Meta:
        verbose_name = _("ligne de facture")
        verbose_name_plural = _("lignes de facture")
        ordering = ("id",)

    def __str__(self) -> str:
        return f"{self.label} × {self.quantity}"

    @property
    def line_total(self) -> Decimal:
        return (self.quantity or Decimal("0")) * (self.unit_price or Decimal("0"))


class Payment(models.Model):
    """Un encaissement rattaché à une facture (§ 3.8)."""

    class Method(models.TextChoices):
        CASH = "cash", _("Espèces")
        CARD = "card", _("Carte bancaire")
        TRANSFER = "transfer", _("Virement")
        CHECK = "check", _("Chèque")
        OTHER = "other", _("Autre")

    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        related_name="payments",
        verbose_name=_("facture"),
    )
    amount = models.DecimalField(_("montant"), max_digits=10, decimal_places=2)
    method = models.CharField(
        _("mode de règlement"),
        max_length=20,
        choices=Method.choices,
        default=Method.CARD,
    )
    received_at = models.DateField(_("encaissé le"), default=timezone.localdate)
    reference = models.CharField(_("référence"), max_length=100, blank=True)
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        verbose_name = _("encaissement")
        verbose_name_plural = _("encaissements")
        ordering = ("-received_at", "-id")

    def __str__(self) -> str:
        return f"{self.amount} — {self.get_method_display()}"
