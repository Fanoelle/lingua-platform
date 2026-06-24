"""
Tests du cloisonnement des données par utilisateur (`accounts.scoping`).

Vérifient qu'au-delà du RBAC par rôle, chaque utilisateur ne voit que les
lignes qui le concernent :

* enseignant → ses séances, présences, apprenants ; son seul profil ;
* apprenant → son planning, ses inscriptions, ses factures/paiements, son
  profil ;
* gestion (staff) → tout.

On construit un « monde » avec DEUX enseignants et DEUX apprenants pour
s'assurer que les données de l'un n'apparaissent jamais chez l'autre.
"""

from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from billing.models import Invoice, InvoiceLine, Payment
from courses.models import Course
from institute.models import Room
from languages.models import Language
from scheduling.models import Attendance, Enrollment, Session
from students.models import Student
from teachers.models import Teacher

User = get_user_model()


def _dt(day, hour):
    naive = datetime(2026, 6, day, hour, 0)
    return timezone.make_aware(naive, timezone.get_current_timezone())


class ScopingWorldMixin:
    """Deux enseignants, deux apprenants, deux cours, des séances et factures."""

    def make_world(self):
        self.staff_user = User.objects.create_user(
            username="staff_x", password="pwd12345", role=User.Role.STAFF
        )

        self.lang = Language.objects.create(name="Anglais", code="en")

        # — Enseignant A et son cours/séance —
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
        self.room = Room.objects.create(name="Salle 1", capacity=10)
        self.session_a = Session.objects.create(
            course=self.course_a, teacher=self.t1, room=self.room,
            start=_dt(10, 9), end=_dt(10, 11),
        )

        # — Enseignant B et son cours/séance —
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

        # — Apprenant 1 (inscrit au cours A) —
        self.s1_user = User.objects.create_user(
            username="student_1", password="pwd12345", role=User.Role.STUDENT
        )
        self.s1 = Student.objects.create(
            user=self.s1_user, first_name="Chloé", last_name="Petit"
        )
        Enrollment.objects.create(
            student=self.s1, course=self.course_a,
            status=Enrollment.Status.ACTIVE,
        )
        self.att1 = Attendance.objects.create(
            session=self.session_a, student=self.s1,
            status=Attendance.Status.PRESENT, recorded_by=self.staff_user,
        )
        self.inv1 = Invoice.objects.create(
            number="F-001", student=self.s1, due_date=_dt(20, 0).date(),
            status=Invoice.Status.SENT,
        )
        InvoiceLine.objects.create(
            invoice=self.inv1, label="Forfait", quantity=1, unit_price=100
        )
        self.pay1 = Payment.objects.create(
            invoice=self.inv1, amount=50, method=Payment.Method.CARD
        )

        # — Apprenant 2 (inscrit au cours B) —
        self.s2_user = User.objects.create_user(
            username="student_2", password="pwd12345", role=User.Role.STUDENT
        )
        self.s2 = Student.objects.create(
            user=self.s2_user, first_name="David", last_name="Roux"
        )
        Enrollment.objects.create(
            student=self.s2, course=self.course_b,
            status=Enrollment.Status.ACTIVE,
        )
        self.inv2 = Invoice.objects.create(
            number="F-002", student=self.s2, due_date=_dt(20, 0).date(),
            status=Invoice.Status.SENT,
        )
        InvoiceLine.objects.create(
            invoice=self.inv2, label="Forfait", quantity=1, unit_price=200
        )

    def _ids(self, resp):
        """Extrait les ids d'une réponse liste (paginée ou non)."""
        data = resp.json()
        rows = data["results"] if isinstance(data, dict) and "results" in data else data
        return {row["id"] for row in rows}


class TeacherScopingTests(ScopingWorldMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.t1_user)

    def test_teacher_sees_only_own_sessions(self):
        resp = self.client.get("/api/sessions/")
        self.assertEqual(resp.status_code, 200)
        ids = self._ids(resp)
        self.assertIn(self.session_a.id, ids)
        self.assertNotIn(self.session_b.id, ids)

    def test_teacher_sees_only_own_attendances(self):
        resp = self.client.get("/api/attendances/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(self._ids(resp), {self.att1.id})

    def test_teacher_sees_only_own_profile(self):
        resp = self.client.get("/api/teachers/")
        self.assertEqual(self._ids(resp), {self.t1.id})

    def test_teacher_sees_only_students_of_own_courses(self):
        resp = self.client.get("/api/students/")
        ids = self._ids(resp)
        self.assertIn(self.s1.id, ids)
        self.assertNotIn(self.s2.id, ids)

    def test_teacher_cannot_open_other_teacher_attendance_sheet(self):
        resp = self.client.get(f"/api/attendances/for-session/{self.session_b.id}/")
        self.assertEqual(resp.status_code, 404)


class StudentScopingTests(ScopingWorldMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.s1_user)

    def test_student_sees_only_own_sessions(self):
        resp = self.client.get("/api/sessions/")
        ids = self._ids(resp)
        self.assertIn(self.session_a.id, ids)
        self.assertNotIn(self.session_b.id, ids)

    def test_student_sees_only_own_invoices(self):
        resp = self.client.get("/api/invoices/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(self._ids(resp), {self.inv1.id})

    def test_student_sees_only_own_payments(self):
        resp = self.client.get("/api/payments/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(self._ids(resp), {self.pay1.id})

    def test_student_sees_only_own_profile(self):
        resp = self.client.get("/api/students/")
        self.assertEqual(self._ids(resp), {self.s1.id})


class ManagementScopingTests(ScopingWorldMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.staff_user)

    def test_staff_sees_all_sessions(self):
        resp = self.client.get("/api/sessions/")
        ids = self._ids(resp)
        self.assertIn(self.session_a.id, ids)
        self.assertIn(self.session_b.id, ids)

    def test_staff_sees_all_invoices(self):
        resp = self.client.get("/api/invoices/")
        ids = self._ids(resp)
        self.assertIn(self.inv1.id, ids)
        self.assertIn(self.inv2.id, ids)

    def test_staff_sees_all_students(self):
        resp = self.client.get("/api/students/")
        ids = self._ids(resp)
        self.assertIn(self.s1.id, ids)
        self.assertIn(self.s2.id, ids)
