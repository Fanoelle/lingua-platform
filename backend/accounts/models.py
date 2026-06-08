"""Modèles de l'app `accounts` : utilisateur personnalisé avec rôles."""

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.translation import gettext_lazy as _


class User(AbstractUser):
    """
    Utilisateur personnalisé de LinguaCampus.

    On hérite d'`AbstractUser` (username, email, password, etc.) et on ajoute
    un rôle métier et un téléphone. Le rôle pilote les autorisations et les
    portails frontend (Phase 1 vague 2 et suivantes).
    """

    class Role(models.TextChoices):
        ADMIN = "admin", _("Administrateur")
        STAFF = "staff", _("Secrétariat")
        TEACHER = "teacher", _("Enseignant")
        STUDENT = "student", _("Apprenant")
        PARENT = "parent", _("Parent")
        DIRECTION = "direction", _("Direction")

    role = models.CharField(
        _("rôle"),
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        help_text=_("Rôle métier de l'utilisateur dans l'institut."),
    )
    phone = models.CharField(
        _("téléphone"),
        max_length=30,
        blank=True,
        help_text=_("Numéro de téléphone de contact."),
    )

    class Meta:
        verbose_name = _("utilisateur")
        verbose_name_plural = _("utilisateurs")
        ordering = ("username",)

    def __str__(self) -> str:
        full = self.get_full_name()
        return f"{full or self.username} ({self.get_role_display()})"
