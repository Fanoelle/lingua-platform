"""Modèles de l'app `courses` : cours proposés par l'institut."""

from django.core.exceptions import ValidationError
from django.db import models
from django.utils.translation import gettext_lazy as _


class CECRLLevel(models.TextChoices):
    """Niveaux du Cadre européen commun de référence pour les langues (CECRL).

    Défini ici car les cours en sont le premier consommateur ; il est réutilisé
    par l'app `students` (champ `current_level`).
    """

    A1 = "A1", "A1"
    A2 = "A2", "A2"
    B1 = "B1", "B1"
    B2 = "B2", "B2"
    C1 = "C1", "C1"
    C2 = "C2", "C2"


class Course(models.Model):
    """Un cours de langue (intitulé, niveau, type, capacités)."""

    class CourseType(models.TextChoices):
        COLLECTIF = "collectif", _("Collectif")
        INDIVIDUEL = "individuel", _("Individuel")
        INTENSIF = "intensif", _("Intensif")
        EN_LIGNE = "en_ligne", _("En ligne")
        PRESENTIEL = "presentiel", _("Présentiel")

    title = models.CharField(
        _("intitulé"),
        max_length=200,
        help_text=_("Intitulé du cours."),
    )
    language = models.ForeignKey(
        "languages.Language",
        on_delete=models.PROTECT,
        related_name="courses",
        verbose_name=_("langue"),
    )
    level = models.CharField(
        _("niveau CECRL"),
        max_length=2,
        choices=CECRLLevel.choices,
    )
    course_type = models.CharField(
        _("type de cours"),
        max_length=20,
        choices=CourseType.choices,
        default=CourseType.COLLECTIF,
    )
    capacity_min = models.PositiveIntegerField(
        _("capacité minimale"),
        default=1,
        help_text=_("Nombre minimal d'apprenants pour ouvrir le cours."),
    )
    capacity_max = models.PositiveIntegerField(
        _("capacité maximale"),
        default=1,
        help_text=_("Nombre maximal d'apprenants accueillis."),
    )
    description = models.TextField(_("description"), blank=True)
    is_active = models.BooleanField(_("actif"), default=True)

    class Meta:
        verbose_name = _("cours")
        verbose_name_plural = _("cours")
        ordering = ("title",)

    def __str__(self) -> str:
        return f"{self.title} [{self.level}]"

    def clean(self):
        """Validation métier : la capacité min ne peut dépasser la capacité max."""
        super().clean()
        if (
            self.capacity_min is not None
            and self.capacity_max is not None
            and self.capacity_min > self.capacity_max
        ):
            raise ValidationError(
                {
                    "capacity_min": _(
                        "La capacité minimale ne peut être supérieure à la "
                        "capacité maximale."
                    )
                }
            )
