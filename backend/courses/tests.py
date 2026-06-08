"""Tests de l'app `courses` : API authentifiée et validation des capacités."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from languages.models import Language

from .models import Course

User = get_user_model()


class CourseAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="staff_course", password="pwd12345", role=User.Role.STAFF
        )
        self.client.force_authenticate(user=self.user)
        self.lang_en = Language.objects.create(name="Anglais", code="en")
        self.lang_es = Language.objects.create(name="Espagnol", code="es")
        Course.objects.create(
            title="Anglais débutant",
            language=self.lang_en,
            level="A1",
            course_type=Course.CourseType.COLLECTIF,
            capacity_min=1,
            capacity_max=10,
        )

    def test_create_course(self):
        resp = self.client.post(
            "/api/courses/",
            {
                "title": "Espagnol intensif B1",
                "language": self.lang_es.id,
                "level": "B1",
                "course_type": "intensif",
                "capacity_min": 2,
                "capacity_max": 8,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Course.objects.filter(title="Espagnol intensif B1").exists())

    def test_capacity_validation(self):
        resp = self.client.post(
            "/api/courses/",
            {
                "title": "Cours invalide",
                "language": self.lang_en.id,
                "level": "A2",
                "course_type": "collectif",
                "capacity_min": 10,
                "capacity_max": 5,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_courses(self):
        resp = self.client.get("/api/courses/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)

    def test_filter_by_language(self):
        resp = self.client.get("/api/courses/", {"language": self.lang_en.id})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)
        resp = self.client.get("/api/courses/", {"language": self.lang_es.id})
        self.assertEqual(resp.data["count"], 0)
