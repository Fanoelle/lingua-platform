"""Tests de l'app `scheduling` : conflits, liste d'attente, présences, RBAC."""

from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from courses.models import Course
from institute.models import Room
from languages.models import Language
from students.models import Student
from teachers.models import Teacher

from .models import Attendance, Enrollment, Session
from .services import detect_conflicts

User = get_user_model()


def _dt(hour, minute=0):
    """Datetime aware sur une date fixe (planning déterministe pour les tests)."""
    naive = datetime(2026, 6, 10, hour, minute)
    return timezone.make_aware(naive, timezone.get_current_timezone())


class SchedulingFixtureMixin:
    def make_world(self):
        self.staff = User.objects.create_user(
            username="staff_sch", password="pwd12345", role=User.Role.STAFF
        )
        self.teacher_user = User.objects.create_user(
            username="teach_sch", password="pwd12345", role=User.Role.TEACHER
        )
        self.lang = Language.objects.create(name="Anglais", code="en")
        self.course = Course.objects.create(
            title="Anglais A1", language=self.lang, level="A1",
            capacity_min=1, capacity_max=2,
        )
        self.course2 = Course.objects.create(
            title="Espagnol A1", language=self.lang, level="A1",
            capacity_min=1, capacity_max=5,
        )
        self.teacher = Teacher.objects.create(first_name="Paul", last_name="Durand")
        self.room = Room.objects.create(name="Salle 1", capacity=10)


class ConflictDetectionTests(SchedulingFixtureMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.staff)
        self.existing = Session.objects.create(
            course=self.course, teacher=self.teacher, room=self.room,
            start=_dt(9), end=_dt(11),
        )

    def test_room_conflict_blocks_creation(self):
        resp = self.client.post(
            "/api/sessions/",
            {
                "course": self.course2.id,
                "room": self.room.id,
                "start": _dt(10).isoformat(),
                "end": _dt(12).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("room", resp.data)

    def test_teacher_conflict_blocks_creation(self):
        resp = self.client.post(
            "/api/sessions/",
            {
                "course": self.course2.id,
                "teacher": self.teacher.id,
                "start": _dt(10).isoformat(),
                "end": _dt(12).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("teacher", resp.data)

    def test_non_overlapping_session_allowed(self):
        resp = self.client.post(
            "/api/sessions/",
            {
                "course": self.course2.id,
                "room": self.room.id,
                "teacher": self.teacher.id,
                "start": _dt(11).isoformat(),
                "end": _dt(12).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_cancelled_session_does_not_conflict(self):
        self.existing.status = Session.Status.CANCELLED
        self.existing.save()
        resp = self.client.post(
            "/api/sessions/",
            {
                "course": self.course2.id,
                "room": self.room.id,
                "start": _dt(10).isoformat(),
                "end": _dt(12).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_end_before_start_rejected(self):
        resp = self.client.post(
            "/api/sessions/",
            {
                "course": self.course2.id,
                "start": _dt(12).isoformat(),
                "end": _dt(10).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_conflict_is_warning_not_blocking(self):
        student = Student.objects.create(first_name="Léa", last_name="B")
        Enrollment.objects.create(student=student, course=self.course)
        Enrollment.objects.create(student=student, course=self.course2)
        # Séance du cours 2 qui chevauche celle du cours 1 : aucun conflit dur.
        candidate = Session(
            course=self.course2, start=_dt(10), end=_dt(12),
            status=Session.Status.PLANNED,
        )
        report = detect_conflicts(candidate)
        self.assertFalse(report["has_blocking"])
        self.assertTrue(report["has_warning"])
        self.assertEqual(report["students"][0]["student_id"], student.id)

    def test_check_conflicts_action(self):
        resp = self.client.post(
            "/api/sessions/check-conflicts/",
            {
                "course": self.course2.id,
                "room": self.room.id,
                "start": _dt(10).isoformat(),
                "end": _dt(12).isoformat(),
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data["has_blocking"])

    def test_calendar_feed_annotates_conflicts(self):
        # Deux séances qui se chevauchent dans la même salle.
        Session.objects.create(
            course=self.course2, room=self.room, start=_dt(15), end=_dt(17),
            status=Session.Status.CANCELLED,  # annulée -> pas de conflit
        )
        resp = self.client.get(
            "/api/sessions/calendar/",
            {"from": _dt(8).isoformat(), "to": _dt(20).isoformat()},
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(resp.data), 1)
        self.assertIn("room_conflict", resp.data[0])


class EnrollmentWaitlistTests(SchedulingFixtureMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.client.force_authenticate(user=self.staff)
        self.s1 = Student.objects.create(first_name="A", last_name="A")
        self.s2 = Student.objects.create(first_name="B", last_name="B")
        self.s3 = Student.objects.create(first_name="C", last_name="C")

    def test_waitlist_when_course_full(self):
        # capacity_max = 2 pour self.course.
        for s in (self.s1, self.s2):
            Enrollment.objects.create(student=s, course=self.course)
        resp = self.client.post(
            "/api/enrollments/",
            {"student": self.s3.id, "course": self.course.id},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["status"], Enrollment.Status.WAITLIST)

    def test_duplicate_enrollment_rejected(self):
        Enrollment.objects.create(student=self.s1, course=self.course)
        resp = self.client.post(
            "/api/enrollments/",
            {"student": self.s1.id, "course": self.course.id},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class AttendanceTests(SchedulingFixtureMixin, APITestCase):
    def setUp(self):
        self.make_world()
        self.student = Student.objects.create(first_name="Léa", last_name="B")
        Enrollment.objects.create(student=self.student, course=self.course)
        self.session = Session.objects.create(
            course=self.course, start=_dt(9), end=_dt(11)
        )

    def test_teacher_can_record_attendance(self):
        self.client.force_authenticate(user=self.teacher_user)
        resp = self.client.post(
            "/api/attendances/",
            {
                "session": self.session.id,
                "student": self.student.id,
                "status": Attendance.Status.PRESENT,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_for_session_lists_enrolled_students(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.get(f"/api/attendances/for-session/{self.session.id}/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["student"], self.student.id)
        self.assertIsNone(resp.data[0]["status"])  # pas encore pointé

    def test_attendance_alerts_threshold(self):
        from institute.models import InstituteSettings

        InstituteSettings.objects.create(absence_threshold=2)
        self.client.force_authenticate(user=self.staff)
        # Deux absences non justifiées sur deux séances du même cours.
        s2 = Session.objects.create(
            course=self.course, start=_dt(13), end=_dt(15)
        )
        Attendance.objects.create(
            session=self.session, student=self.student,
            status=Attendance.Status.ABSENT,
        )
        Attendance.objects.create(
            session=s2, student=self.student, status=Attendance.Status.ABSENT
        )
        resp = self.client.get("/api/attendance-alerts/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["threshold"], 2)
        self.assertEqual(len(resp.data["alerts"]), 1)
        self.assertEqual(resp.data["alerts"][0]["absences"], 2)
        self.assertEqual(resp.data["alerts"][0]["student_id"], self.student.id)
