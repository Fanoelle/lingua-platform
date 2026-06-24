"""
Tests de l'app `pedagogy` (Phase 4) : évaluations, résultats, progression par
compétence, passage de niveau et attestations.

Couvre :
  * le CRUD via l'API et les règles métier (référence d'attestation générée,
    synchronisation du niveau courant lors d'un passage de niveau) ;
  * le RBAC (enseignant peut saisir, apprenant non) ;
  * le cloisonnement par utilisateur (chaque acteur ne voit que ses données).
"""

from datetime import datetime

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from courses.models import Course
from languages.models import Language
from scheduling.models import Enrollment, Session
from institute.models import Room
from students.models import Student
from teachers.models import Teacher

from .models import (
    Certificate,
    Evaluation,
    EvaluationResult,
    LevelChange,
    SkillAssessment,
)

User = get_user_model()


def _dt(day, hour):
    naive = datetime(2026, 6, day, hour, 0)
    return timezone.make_aware(naive, timezone.get_current_timezone())


class PedagogyWorldMixin:
    """Deux enseignants, deux apprenants, deux cours et des séances.

    Chaque enseignant donne un cours ; chaque apprenant est inscrit à l'un
    d'eux. Sert à vérifier que les données de l'un n'apparaissent pas chez
    l'autre.
    """

    def make_world(self):
        self.staff_user = User.objects.create_user(
            username="staff_x", password="pwd12345", role=User.Role.STAFF
        )
        self.lang = Language.objects.create(name="Anglais", code="en")
        self.room = Room.objects.create(name="Salle 1", capacity=10)

        # Enseignant A → cours A → apprenant 1
        self.t1_user = User.objects.create_user(
            username="teacher_a", password="pwd12345", role=User.Role.TEACHER
        )
        self.t1 = Teacher.objects.create(
            user=self.t1_user, first_name="Alice", last_name="Martin"
        )
        self.course_a = Course.objects.create(
            title="Anglais A1", language=self.lang, level="A1",
            capacity_min=1, capacity_max=5,
        )
        self.session_a = Session.objects.create(
            course=self.course_a, teacher=self.t1, room=self.room,
            start=_dt(10, 9), end=_dt(10, 11),
        )
        self.s1_user = User.objects.create_user(
            username="student_1", password="pwd12345", role=User.Role.STUDENT
        )
        self.s1 = Student.objects.create(
            user=self.s1_user, first_name="Chloé", last_name="Petit",
            current_level="A1",
        )
        Enrollment.objects.create(
            student=self.s1, course=self.course_a,
            status=Enrollment.Status.ACTIVE,
        )

        # Enseignant B → cours B → apprenant 2
        self.t2_user = User.objects.create_user(
            username="teacher_b", password="pwd12345", role=User.Role.TEACHER
        )
        self.t2 = Teacher.objects.create(
            user=self.t2_user, first_name="Bruno", last_name="Lefevre"
        )
        self.course_b = Course.objects.create(
            title="Anglais B1", language=self.lang, level="B1",
            capacity_min=1, capacity_max=5,
        )
        self.session_b = Session.objects.create(
            course=self.course_b, teacher=self.t2, room=self.room,
            start=_dt(11, 9), end=_dt(11, 11),
        )
        self.s2_user = User.objects.create_user(
            username="student_2", password="pwd12345", role=User.Role.STUDENT
        )
        self.s2 = Student.objects.create(
            user=self.s2_user, first_name="David", last_name="Roux",
            current_level="B1",
        )
        Enrollment.objects.create(
            student=self.s2, course=self.course_b,
            status=Enrollment.Status.ACTIVE,
        )

        # Une évaluation par cours, avec un résultat pour l'apprenant inscrit.
        self.eval_a = Evaluation.objects.create(
            course=self.course_a, title="Test 1", date=_dt(10, 0).date(),
            max_score=20,
        )
        self.result_a = EvaluationResult.objects.create(
            evaluation=self.eval_a, student=self.s1, score=15,
        )
        self.eval_b = Evaluation.objects.create(
            course=self.course_b, title="Test 1", date=_dt(11, 0).date(),
            max_score=20,
        )
        self.result_b = EvaluationResult.objects.create(
            evaluation=self.eval_b, student=self.s2, score=12,
        )

    def _ids(self, resp):
        data = resp.json()
        rows = data["results"] if isinstance(data, dict) and "results" in data else data
        return {row["id"] for row in rows}


class EvaluationApiTests(PedagogyWorldMixin, APITestCase):
    """CRUD et règles métier (côté secrétariat / enseignant)."""

    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.staff_user)

    def test_create_evaluation_and_result(self):
        resp = self.client.post(
            "/api/evaluations/",
            {
                "course": self.course_a.id,
                "title": "Examen final",
                "kind": "exam",
                "date": "2026-06-20",
                "max_score": "20",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.content)
        eval_id = resp.json()["id"]

        resp = self.client.post(
            "/api/evaluation-results/",
            {"evaluation": eval_id, "student": self.s1.id, "score": "18"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.content)
        body = resp.json()
        self.assertEqual(body["percentage"], 90.0)

    def test_score_cannot_exceed_max(self):
        resp = self.client.post(
            "/api/evaluation-results/",
            {"evaluation": self.eval_a.id, "student": self.s2.id, "score": "25"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_level_change_updates_student_current_level(self):
        resp = self.client.post(
            "/api/level-changes/",
            {
                "student": self.s1.id,
                "from_level": "A1",
                "to_level": "A2",
                "date": "2026-06-20",
                "reason": "Progression validée",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.content)
        self.s1.refresh_from_db()
        self.assertEqual(self.s1.current_level, "A2")

    def test_certificate_reference_is_generated(self):
        resp = self.client.post(
            "/api/certificates/",
            {
                "student": self.s1.id,
                "kind": "completion",
                "level": "A2",
                "issue_date": "2026-06-20",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.content)
        ref = resp.json()["reference"]
        self.assertTrue(ref.startswith("ATT-2026-"))
        self.assertTrue(ref.endswith("0001"))

    def test_skill_assessment_create(self):
        resp = self.client.post(
            "/api/skill-assessments/",
            {
                "student": self.s1.id,
                "skill": "oral_expression",
                "level": "A2",
                "date": "2026-06-20",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.content)

    def test_certificate_pdf_download(self):
        cert = Certificate.objects.create(
            student=self.s1,
            course=self.course_a,
            kind=Certificate.Kind.LEVEL,
            level="A2",
            reference="ATT-2026-9999",
        )
        resp = self.client.get(f"/api/certificates/{cert.id}/pdf/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "application/pdf")
        # En-tête de fichier PDF valide.
        self.assertTrue(resp.content.startswith(b"%PDF"))


class PedagogyRbacTests(PedagogyWorldMixin, APITestCase):
    """Le RBAC : enseignant peut saisir des notes, l'apprenant non."""

    def setUp(self):
        self.make_world()

    def test_teacher_can_create_result(self):
        self.client.force_authenticate(user=self.t1_user)
        resp = self.client.post(
            "/api/evaluation-results/",
            {"evaluation": self.eval_a.id, "student": self.s1.id, "score": "10"},
            format="json",
        )
        # L'apprenant 1 a déjà un résultat sur eval_a (unicité) → 400, mais pas 403.
        self.assertIn(resp.status_code, (201, 400))
        self.assertNotEqual(resp.status_code, 403)

    def test_student_cannot_create_result(self):
        self.client.force_authenticate(user=self.s1_user)
        resp = self.client.post(
            "/api/evaluation-results/",
            {"evaluation": self.eval_a.id, "student": self.s1.id, "score": "20"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_student_cannot_create_certificate(self):
        self.client.force_authenticate(user=self.s1_user)
        resp = self.client.post(
            "/api/certificates/",
            {"student": self.s1.id, "kind": "completion", "level": "A2"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    def test_teacher_cannot_create_certificate(self):
        # Les attestations sont réservées au secrétariat / administration.
        self.client.force_authenticate(user=self.t1_user)
        resp = self.client.post(
            "/api/certificates/",
            {"student": self.s1.id, "kind": "completion", "level": "A2"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)


class PedagogyScopingTests(PedagogyWorldMixin, APITestCase):
    """Cloisonnement : chaque acteur ne voit que ses propres données."""

    def setUp(self):
        self.make_world()

    def test_teacher_sees_only_own_course_evaluations(self):
        self.client.force_authenticate(user=self.t1_user)
        resp = self.client.get("/api/evaluations/")
        ids = self._ids(resp)
        self.assertIn(self.eval_a.id, ids)
        self.assertNotIn(self.eval_b.id, ids)

    def test_teacher_sees_only_own_course_results(self):
        self.client.force_authenticate(user=self.t1_user)
        resp = self.client.get("/api/evaluation-results/")
        ids = self._ids(resp)
        self.assertIn(self.result_a.id, ids)
        self.assertNotIn(self.result_b.id, ids)

    def test_student_sees_only_own_results(self):
        self.client.force_authenticate(user=self.s1_user)
        resp = self.client.get("/api/evaluation-results/")
        self.assertEqual(self._ids(resp), {self.result_a.id})

    def test_student_sees_only_own_evaluations(self):
        self.client.force_authenticate(user=self.s1_user)
        resp = self.client.get("/api/evaluations/")
        ids = self._ids(resp)
        self.assertIn(self.eval_a.id, ids)
        self.assertNotIn(self.eval_b.id, ids)

    def test_staff_sees_all_evaluations(self):
        self.client.force_authenticate(user=self.staff_user)
        resp = self.client.get("/api/evaluations/")
        ids = self._ids(resp)
        self.assertIn(self.eval_a.id, ids)
        self.assertIn(self.eval_b.id, ids)

    def test_student_cannot_download_other_certificate(self):
        other_cert = Certificate.objects.create(
            student=self.s2, kind=Certificate.Kind.COMPLETION,
            reference="ATT-2026-8888",
        )
        self.client.force_authenticate(user=self.s1_user)
        resp = self.client.get(f"/api/certificates/{other_cert.id}/pdf/")
        self.assertEqual(resp.status_code, 404)
