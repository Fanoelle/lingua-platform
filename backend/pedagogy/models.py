"""Modèles de l'app `pedagogy` : évaluations, progression et attestations.

Couvre la phase 4 « Pédagogie » du cahier des charges :
  * § 3.7 Évaluations (tests, examens, devoirs) et leurs résultats ;
  * § 3.7 Progression par compétence (expression orale/écrite, compréhension) ;
  * § 3.7 Passage de niveau CECRL (historisé) ;
  * § 3.7 Attestation / certificat de fin de parcours.

Conventions reprises des apps de domaine existantes (`scheduling`, `billing`) :
`TextChoices`, libellés traduits, `Meta` (ordering/constraints/indexes),
propriétés calculées et validation via `clean()`.
"""

from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

# Réutilisation des niveaux CECRL définis dans l'app `courses`.
from courses.models import CECRLLevel


class Evaluation(models.Model):
    """Une épreuve évaluée rattachée à un cours (§ 3.7).

    Test, examen ou devoir, daté, noté sur un barème (``max_score``). Les
    résultats individuels des apprenants sont portés par ``EvaluationResult``.
    """

    class Kind(models.TextChoices):
        TEST = "test", _("Test")
        EXAM = "exam", _("Examen")
        HOMEWORK = "homework", _("Devoir")

    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="evaluations",
        verbose_name=_("cours"),
    )
    title = models.CharField(_("intitulé"), max_length=200)
    kind = models.CharField(
        _("type"),
        max_length=20,
        choices=Kind.choices,
        default=Kind.TEST,
    )
    date = models.DateField(_("date"), default=timezone.localdate)
    max_score = models.DecimalField(
        _("barème"),
        max_digits=6,
        decimal_places=2,
        default=Decimal("20"),
        help_text=_("Note maximale possible (ex. 20)."),
    )
    description = models.TextField(_("consignes"), blank=True)
    created_at = models.DateTimeField(_("créée le"), auto_now_add=True)

    class Meta:
        verbose_name = _("évaluation")
        verbose_name_plural = _("évaluations")
        ordering = ("-date", "-id")
        indexes = [models.Index(fields=("course", "date"))]

    def __str__(self) -> str:
        return f"{self.title} ({self.get_kind_display()})"

    def clean(self):
        super().clean()
        if self.max_score is not None and self.max_score <= 0:
            raise ValidationError(
                {"max_score": _("Le barème doit être strictement positif.")}
            )


class EvaluationResult(models.Model):
    """Résultat d'un apprenant à une évaluation (§ 3.7)."""

    evaluation = models.ForeignKey(
        Evaluation,
        on_delete=models.CASCADE,
        related_name="results",
        verbose_name=_("évaluation"),
    )
    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="evaluation_results",
        verbose_name=_("apprenant"),
    )
    score = models.DecimalField(
        _("note obtenue"),
        max_digits=6,
        decimal_places=2,
        help_text=_("Note de l'apprenant, sur le barème de l'évaluation."),
    )
    comment = models.TextField(_("appréciation"), blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_results",
        verbose_name=_("saisi par"),
    )
    recorded_at = models.DateTimeField(_("saisi le"), auto_now=True)

    class Meta:
        verbose_name = _("résultat d'évaluation")
        verbose_name_plural = _("résultats d'évaluation")
        ordering = ("-evaluation__date", "student__last_name")
        constraints = [
            models.UniqueConstraint(
                fields=("evaluation", "student"),
                name="unique_result_evaluation_student",
            )
        ]

    def __str__(self) -> str:
        return f"{self.student} — {self.score}/{self.evaluation.max_score}"

    @property
    def percentage(self) -> float:
        """Note ramenée en pourcentage du barème (0 si barème incohérent)."""
        maximum = self.evaluation.max_score if self.evaluation_id else None
        if not maximum or maximum <= 0:
            return 0.0
        return round(float(self.score) / float(maximum) * 100, 1)

    def clean(self):
        super().clean()
        if self.score is not None and self.score < 0:
            raise ValidationError(
                {"score": _("La note ne peut pas être négative.")}
            )
        if (
            self.score is not None
            and self.evaluation_id
            and self.evaluation.max_score
            and self.score > self.evaluation.max_score
        ):
            raise ValidationError(
                {"score": _("La note ne peut pas dépasser le barème.")}
            )


class Skill(models.TextChoices):
    """Compétences langagières suivies (§ 3.7)."""

    ORAL_EXPRESSION = "oral_expression", _("Expression orale")
    WRITTEN_EXPRESSION = "written_expression", _("Expression écrite")
    ORAL_COMPREHENSION = "oral_comprehension", _("Compréhension orale")
    WRITTEN_COMPREHENSION = "written_comprehension", _("Compréhension écrite")


class SkillAssessment(models.Model):
    """Évaluation d'une compétence d'un apprenant à un instant donné (§ 3.7).

    L'accumulation de ces points dans le temps matérialise la **progression
    par compétence** affichée sur la fiche de l'apprenant.
    """

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="skill_assessments",
        verbose_name=_("apprenant"),
    )
    skill = models.CharField(
        _("compétence"),
        max_length=30,
        choices=Skill.choices,
    )
    level = models.CharField(
        _("niveau atteint (CECRL)"),
        max_length=2,
        choices=CECRLLevel.choices,
        help_text=_("Niveau CECRL estimé pour cette compétence."),
    )
    date = models.DateField(_("date"), default=timezone.localdate)
    comment = models.TextField(_("commentaire"), blank=True)
    assessed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="skill_assessments",
        verbose_name=_("évalué par"),
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        verbose_name = _("évaluation de compétence")
        verbose_name_plural = _("évaluations de compétence")
        ordering = ("-date", "-id")
        indexes = [models.Index(fields=("student", "skill", "date"))]

    def __str__(self) -> str:
        return f"{self.student} — {self.get_skill_display()} : {self.level}"


class LevelChange(models.Model):
    """Trace historisée d'un passage de niveau CECRL d'un apprenant (§ 3.7).

    Conserve l'ancien et le nouveau niveau pour tracer la progression globale.
    Met à jour le ``current_level`` de la fiche apprenant (côté service/vue).
    """

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="level_changes",
        verbose_name=_("apprenant"),
    )
    from_level = models.CharField(
        _("niveau précédent"),
        max_length=2,
        choices=CECRLLevel.choices,
        blank=True,
        help_text=_("Vide si premier niveau attribué."),
    )
    to_level = models.CharField(
        _("nouveau niveau"),
        max_length=2,
        choices=CECRLLevel.choices,
    )
    date = models.DateField(_("date"), default=timezone.localdate)
    reason = models.TextField(_("motif"), blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_level_changes",
        verbose_name=_("acté par"),
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        verbose_name = _("passage de niveau")
        verbose_name_plural = _("passages de niveau")
        ordering = ("-date", "-id")
        indexes = [models.Index(fields=("student", "date"))]

    def __str__(self) -> str:
        previous = self.from_level or "—"
        return f"{self.student} : {previous} → {self.to_level}"


class Certificate(models.Model):
    """Attestation / certificat de fin de parcours d'un apprenant (§ 3.7).

    Document attestant un niveau atteint, éventuellement rattaché à un cours.
    Le rendu PDF est produit à la demande par un service dédié (sous-étape
    suivante) ; ce modèle porte les métadonnées et la référence.
    """

    class Kind(models.TextChoices):
        ATTENDANCE = "attendance", _("Attestation d'assiduité")
        LEVEL = "level", _("Attestation de niveau")
        COMPLETION = "completion", _("Certificat de fin de parcours")

    student = models.ForeignKey(
        "students.Student",
        on_delete=models.CASCADE,
        related_name="certificates",
        verbose_name=_("apprenant"),
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="certificates",
        verbose_name=_("cours"),
    )
    kind = models.CharField(
        _("type"),
        max_length=20,
        choices=Kind.choices,
        default=Kind.COMPLETION,
    )
    level = models.CharField(
        _("niveau attesté (CECRL)"),
        max_length=2,
        choices=CECRLLevel.choices,
        blank=True,
    )
    reference = models.CharField(
        _("référence"),
        max_length=40,
        unique=True,
        help_text=_("Référence unique du document (générée à la création)."),
    )
    issue_date = models.DateField(_("date de délivrance"), default=timezone.localdate)
    mention = models.TextField(_("mention"), blank=True)
    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="issued_certificates",
        verbose_name=_("délivré par"),
    )
    created_at = models.DateTimeField(_("créé le"), auto_now_add=True)

    class Meta:
        verbose_name = _("attestation")
        verbose_name_plural = _("attestations")
        ordering = ("-issue_date", "-id")

    def __str__(self) -> str:
        return f"{self.reference} — {self.student}"
