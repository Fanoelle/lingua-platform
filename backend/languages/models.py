"""Modèles de l'app `languages` : langues enseignées par l'institut."""

from django.db import models
from django.utils.translation import gettext_lazy as _


class Language(models.Model):
    """Une langue proposée à l'institut (ex. Anglais, code ISO `en`)."""

    name = models.CharField(
        _("nom"),
        max_length=100,
        unique=True,
        help_text=_("Nom de la langue (ex. Anglais)."),
    )
    code = models.CharField(
        _("code ISO"),
        max_length=10,
        unique=True,
        help_text=_("Code ISO court de la langue (ex. en, fr, es)."),
    )
    is_active = models.BooleanField(
        _("active"),
        default=True,
        help_text=_("Indique si la langue est proposée actuellement."),
    )

    class Meta:
        verbose_name = _("langue")
        verbose_name_plural = _("langues")
        ordering = ("name",)

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"
