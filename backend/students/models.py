"""Modèles de l'app `students` : apprenants (et prospects via le statut)."""

from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

# Réutilisation des niveaux CECRL définis dans l'app `courses`.
from courses.models import CECRLLevel


class Student(models.Model):
    """Un apprenant de l'institut.

    Le statut `prospect` couvre le volet CRM minimal : un contact entrant peut
    exister sans compte utilisateur (FK `user` nullable).
    """

    class Status(models.TextChoices):
        PROSPECT = "prospect", _("Prospect")
        ACTIF = "actif", _("Actif")
        EN_PAUSE = "en_pause", _("En pause")
        DIPLOME = "diplome", _("Diplômé")
        ABANDON = "abandon", _("Abandon")

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="student_profiles",
        verbose_name=_("compte utilisateur"),
        help_text=_("Compte LinguaCampus lié (facultatif)."),
    )
    first_name = models.CharField(_("prénom"), max_length=100)
    last_name = models.CharField(_("nom"), max_length=100)
    email = models.EmailField(_("e-mail"), blank=True)
    phone = models.CharField(_("téléphone"), max_length=30, blank=True)
    native_language = models.CharField(
        _("langue maternelle"),
        max_length=100,
        blank=True,
    )
    birth_date = models.DateField(_("date de naissance"), null=True, blank=True)
    current_level = models.CharField(
        _("niveau actuel (CECRL)"),
        max_length=2,
        choices=CECRLLevel.choices,
        blank=True,
    )
    status = models.CharField(
        _("statut"),
        max_length=20,
        choices=Status.choices,
        default=Status.PROSPECT,
    )
    goals = models.TextField(
        _("objectifs"),
        blank=True,
        help_text=_("Objectifs d'apprentissage de l'apprenant."),
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        verbose_name = _("apprenant")
        verbose_name_plural = _("apprenants")
        ordering = ("last_name", "first_name")

    def __str__(self) -> str:
        return f"{self.first_name} {self.last_name} ({self.get_status_display()})"
