"""Modèles de l'app `scheduling` : inscriptions, sessions et présences.

Couvre la phase 2 « Exploitation » du cahier des charges :
  * § 3.5 Inscriptions (à un cours, avec liste d'attente et conditions tarifaires)
  * § 3.4 Sessions et planification (séances datées, salle, enseignant)
  * § 3.6 Suivi des présences (présence / absence / retard / absence justifiée)
"""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils.translation import gettext_lazy as _


class Enrollment(models.Model):
    """Inscription d'un apprenant à un cours (cursus).

    Les conditions tarifaires (formule, réduction, bourse) sont figées au moment
    de l'inscription (§ 3.5). Lorsqu'un cours est complet, l'inscription est
    placée en liste d'attente (statut ``WAITLIST``).
    """

    class Status(models.TextChoices):
        ACTIVE = "active", _("Inscrit")
        WAITLIST = "waitlist", _("Liste d'attente")
        COMPLETED = "completed", _("Terminé")
        CANCELLED = "cancelled", _("Annulé")

    class PricingMode(models.TextChoices):
        SESSION = "session", _("À la séance")
        PACKAGE = "package", _("Forfait")
        SUBSCRIPTION = "subscription", _("Abonnement")

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="enrollments",
        verbose_name=_("apprenant"),
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.PROTECT,
        related_name="enrollments",
        verbose_name=_("cours"),
    )
    status = models.CharField(
        _("statut"),
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )
    pricing_mode = models.CharField(
        _("formule tarifaire"),
        max_length=20,
        choices=PricingMode.choices,
        default=PricingMode.PACKAGE,
    )
    discount_percent = models.DecimalField(
        _("réduction (%)"),
        max_digits=5,
        decimal_places=2,
        default=0,
        help_text=_("Réduction appliquée, en pourcentage (0–100)."),
    )
    scholarship = models.BooleanField(
        _("bourse"),
        default=False,
        help_text=_("L'apprenant bénéficie d'une bourse."),
    )
    enrolled_at = models.DateTimeField(_("inscrit le"), auto_now_add=True)
    notes = models.TextField(_("remarques"), blank=True)

    class Meta:
        verbose_name = _("inscription")
        verbose_name_plural = _("inscriptions")
        ordering = ("-enrolled_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("student", "course"),
                name="unique_enrollment_student_course",
            )
        ]

    def __str__(self) -> str:
        return f"{self.student} → {self.course} ({self.get_status_display()})"

    def clean(self):
        super().clean()
        if self.discount_percent is not None and not (
            0 <= self.discount_percent <= 100
        ):
            raise ValidationError(
                {"discount_percent": _("La réduction doit être comprise entre 0 et 100.")}
            )


class Session(models.Model):
    """Une séance programmée d'un cours (événement du planning).

    Une séance porte une date/heure de début et de fin, un enseignant et,
    en présentiel, une salle. Le planning signale les conflits d'affectation
    (salle, enseignant, apprenant) — cf. ``scheduling.services``.
    """

    class Status(models.TextChoices):
        PLANNED = "planned", _("Planifiée")
        CONFIRMED = "confirmed", _("Confirmée")
        DONE = "done", _("Terminée")
        CANCELLED = "cancelled", _("Annulée")

    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.PROTECT,
        related_name="sessions",
        verbose_name=_("cours"),
    )
    teacher = models.ForeignKey(
        "teachers.Teacher",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sessions",
        verbose_name=_("enseignant"),
    )
    room = models.ForeignKey(
        "institute.Room",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sessions",
        verbose_name=_("salle"),
        help_text=_("Laisser vide pour une séance à distance."),
    )
    start = models.DateTimeField(_("début"))
    end = models.DateTimeField(_("fin"))
    status = models.CharField(
        _("statut"),
        max_length=20,
        choices=Status.choices,
        default=Status.PLANNED,
    )
    notes = models.TextField(_("remarques"), blank=True)

    class Meta:
        verbose_name = _("séance")
        verbose_name_plural = _("séances")
        ordering = ("start",)
        indexes = [
            models.Index(fields=("start", "end")),
            models.Index(fields=("teacher", "start")),
            models.Index(fields=("room", "start")),
        ]

    def __str__(self) -> str:
        return f"{self.course} — {self.start:%d/%m %H:%M}"

    @property
    def duration_hours(self) -> float:
        """Durée de la séance en heures (0 si incohérente)."""
        if not (self.start and self.end) or self.end <= self.start:
            return 0.0
        return round((self.end - self.start).total_seconds() / 3600, 2)

    @property
    def is_cancelled(self) -> bool:
        return self.status == self.Status.CANCELLED

    def clean(self):
        super().clean()
        if self.start and self.end and self.end <= self.start:
            raise ValidationError(
                {"end": _("La fin doit être postérieure au début.")}
            )


class Attendance(models.Model):
    """Feuille de présence d'un apprenant pour une séance (§ 3.6)."""

    class Status(models.TextChoices):
        PRESENT = "present", _("Présent")
        ABSENT = "absent", _("Absent")
        LATE = "late", _("En retard")
        EXCUSED = "excused", _("Absence justifiée")

    session = models.ForeignKey(
        Session,
        on_delete=models.CASCADE,
        related_name="attendances",
        verbose_name=_("séance"),
    )
    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="attendances",
        verbose_name=_("apprenant"),
    )
    status = models.CharField(
        _("présence"),
        max_length=20,
        choices=Status.choices,
        default=Status.PRESENT,
    )
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_attendances",
        verbose_name=_("saisi par"),
    )
    recorded_at = models.DateTimeField(_("saisi le"), auto_now=True)

    class Meta:
        verbose_name = _("présence")
        verbose_name_plural = _("présences")
        ordering = ("-session__start",)
        constraints = [
            models.UniqueConstraint(
                fields=("session", "student"),
                name="unique_attendance_session_student",
            )
        ]

    def __str__(self) -> str:
        return f"{self.student} — {self.get_status_display()}"

    @property
    def counts_as_absence(self) -> bool:
        """Une absence non justifiée compte dans le seuil d'absentéisme."""
        return self.status == self.Status.ABSENT
