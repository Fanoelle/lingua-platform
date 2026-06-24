"""Serializers DRF pour l'app `pedagogy` (évaluations, progression, attestations)."""

from rest_framework import serializers

from .models import (
    Certificate,
    Evaluation,
    EvaluationResult,
    LevelChange,
    SkillAssessment,
)


class EvaluationResultSerializer(serializers.ModelSerializer):
    """Résultat d'un apprenant à une évaluation."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)
    percentage = serializers.FloatField(read_only=True)
    max_score = serializers.DecimalField(
        source="evaluation.max_score",
        max_digits=6,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = EvaluationResult
        fields = (
            "id",
            "evaluation",
            "student",
            "student_name",
            "score",
            "max_score",
            "percentage",
            "comment",
            "recorded_at",
        )
        read_only_fields = ("id", "recorded_at")

    def validate(self, attrs):
        evaluation = attrs.get("evaluation") or getattr(
            self.instance, "evaluation", None
        )
        score = attrs.get("score", getattr(self.instance, "score", None))
        if evaluation and score is not None:
            if score < 0:
                raise serializers.ValidationError(
                    {"score": "La note ne peut pas être négative."}
                )
            if evaluation.max_score and score > evaluation.max_score:
                raise serializers.ValidationError(
                    {"score": "La note ne peut pas dépasser le barème."}
                )
        return attrs


class EvaluationSerializer(serializers.ModelSerializer):
    """Évaluation (épreuve) rattachée à un cours, avec ses résultats imbriqués."""

    course_title = serializers.CharField(source="course.title", read_only=True)
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    results = EvaluationResultSerializer(many=True, read_only=True)
    results_count = serializers.IntegerField(
        source="results.count", read_only=True
    )

    class Meta:
        model = Evaluation
        fields = (
            "id",
            "course",
            "course_title",
            "title",
            "kind",
            "kind_display",
            "date",
            "max_score",
            "description",
            "results",
            "results_count",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def validate_max_score(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Le barème doit être strictement positif."
            )
        return value


class SkillAssessmentSerializer(serializers.ModelSerializer):
    """Évaluation d'une compétence (progression)."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)
    skill_display = serializers.CharField(source="get_skill_display", read_only=True)

    class Meta:
        model = SkillAssessment
        fields = (
            "id",
            "student",
            "student_name",
            "skill",
            "skill_display",
            "level",
            "date",
            "comment",
            "created_at",
        )
        read_only_fields = ("id", "created_at")


class LevelChangeSerializer(serializers.ModelSerializer):
    """Passage de niveau CECRL historisé."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)

    class Meta:
        model = LevelChange
        fields = (
            "id",
            "student",
            "student_name",
            "from_level",
            "to_level",
            "date",
            "reason",
            "created_at",
        )
        read_only_fields = ("id", "created_at")


class CertificateSerializer(serializers.ModelSerializer):
    """Attestation / certificat de fin de parcours."""

    student_name = serializers.CharField(source="student.__str__", read_only=True)
    course_title = serializers.CharField(
        source="course.title", read_only=True, default=None
    )
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = Certificate
        fields = (
            "id",
            "student",
            "student_name",
            "course",
            "course_title",
            "kind",
            "kind_display",
            "level",
            "reference",
            "issue_date",
            "mention",
            "created_at",
        )
        # La référence est générée côté serveur (vue) : lecture seule ici.
        read_only_fields = ("id", "reference", "created_at")
