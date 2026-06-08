"""Modèles de l'app `institute` : paramétrage de la plateforme et salles.

Couvre le volet « Paramétrage » du rôle Administrateur (cahier des charges § 2)
et la description des salles (§ 3.4 : « Les salles sont décrites par leur
capacité et leur équipement »).
"""

from django.core.exceptions import ValidationError
from django.db import models
from django.utils.translation import gettext_lazy as _


class InstituteSettings(models.Model):
    """Réglages globaux de l'institut (objet unique, « singleton »).

    Une seule ligne existe (``pk=1``) : elle porte l'identité de l'institut, la
    devise et les valeurs par défaut de la facturation et des alertes. On y
    accède via :meth:`load`.
    """

    name = models.CharField(
        _("nom de l'institut"),
        max_length=200,
        default="LinguaCampus",
    )
    legal_name = models.CharField(_("raison sociale"), max_length=200, blank=True)
    address = models.TextField(_("adresse"), blank=True)
    email = models.EmailField(_("e-mail de contact"), blank=True)
    phone = models.CharField(_("téléphone"), max_length=30, blank=True)

    currency = models.CharField(
        _("devise"),
        max_length=3,
        default="EUR",
        help_text=_("Code ISO 4217 (ex. EUR, CHF, MAD)."),
    )
    invoice_prefix = models.CharField(
        _("préfixe des factures"),
        max_length=10,
        default="FAC",
        help_text=_("Préfixe des numéros de facture (ex. FAC-2026-0001)."),
    )
    payment_terms_days = models.PositiveIntegerField(
        _("délai de paiement (jours)"),
        default=30,
        help_text=_("Échéance par défaut appliquée aux nouvelles factures."),
    )
    absence_threshold = models.PositiveIntegerField(
        _("seuil d'absences"),
        default=3,
        help_text=_(
            "Nombre d'absences déclenchant une alerte de suivi (§ 3.6)."
        ),
    )
    updated_at = models.DateTimeField(_("mis à jour le"), auto_now=True)

    class Meta:
        verbose_name = _("paramètres de l'institut")
        verbose_name_plural = _("paramètres de l'institut")

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        # Force l'unicité : il n'existe qu'une seule ligne de réglages.
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls) -> "InstituteSettings":
        """Renvoie l'instance unique, en la créant au besoin."""
        obj, _created = cls.objects.get_or_create(pk=1)
        return obj


class Room(models.Model):
    """Une salle de l'institut, décrite par sa capacité et son équipement."""

    name = models.CharField(_("nom"), max_length=100, unique=True)
    capacity = models.PositiveIntegerField(
        _("capacité"),
        default=10,
        help_text=_("Nombre maximal de personnes accueillies."),
    )
    equipment = models.TextField(
        _("équipement"),
        blank=True,
        help_text=_("Vidéoprojecteur, tableau interactif, visioconférence…"),
    )
    location = models.CharField(
        _("emplacement"),
        max_length=150,
        blank=True,
        help_text=_("Bâtiment, étage ou repère (ex. « Bâtiment A, 2e étage »)."),
    )
    is_active = models.BooleanField(_("active"), default=True)

    class Meta:
        verbose_name = _("salle")
        verbose_name_plural = _("salles")
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name

    def clean(self):
        super().clean()
        if self.capacity is not None and self.capacity < 1:
            raise ValidationError(
                {"capacity": _("La capacité doit être d'au moins 1.")}
            )
