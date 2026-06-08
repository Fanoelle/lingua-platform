"""Modèles de l'app `teachers` : enseignants de l'institut."""

from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _


class Teacher(models.Model):
    """Un enseignant, rattaché à une ou plusieurs langues."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="teacher_profiles",
        verbose_name=_("compte utilisateur"),
        help_text=_("Compte LinguaCampus lié (facultatif)."),
    )
    first_name = models.CharField(_("prénom"), max_length=100)
    last_name = models.CharField(_("nom"), max_length=100)
    email = models.EmailField(_("e-mail"), blank=True)
    phone = models.CharField(_("téléphone"), max_length=30, blank=True)
    languages = models.ManyToManyField(
        "languages.Language",
        related_name="teachers",
        verbose_name=_("langues enseignées"),
        blank=True,
    )
    qualifications = models.TextField(
        _("qualifications"),
        blank=True,
        help_text=_("Diplômes, certifications et expérience."),
    )
    hourly_rate = models.DecimalField(
        _("tarif horaire"),
        max_digits=7,
        decimal_places=2,
        default=0,
        help_text=_("Tarif horaire de l'enseignant."),
    )
    is_active = models.BooleanField(_("actif"), default=True)

    class Meta:
        verbose_name = _("enseignant")
        verbose_name_plural = _("enseignants")
        ordering = ("last_name", "first_name")

    def __str__(self) -> str:
        return f"{self.first_name} {self.last_name}"
