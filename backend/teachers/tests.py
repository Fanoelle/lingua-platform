"""Tests de l'app `teachers` : API authentifiée (création, listing, filtre)."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from languages.models import Language

from .models import Teacher

User = get_user_model()


class TeacherAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="staff_teacher", password="pwd12345", role=User.Role.STAFF
        )
        self.client.force_authenticate(user=self.user)
        self.lang_en = Language.objects.create(name="Anglais", code="en")
        t = Teacher.objects.create(
            first_name="Paul", last_name="Durand", hourly_rate=40
        )
        t.languages.add(self.lang_en)
        Teacher.objects.create(
            first_name="Inactif", last_name="Test", hourly_rate=0, is_active=False
        )

    def test_create_teacher(self):
        resp = self.client.post(
            "/api/teachers/",
            {
                "first_name": "Jane",
                "last_name": "Smith",
                "languages": [self.lang_en.id],
                "hourly_rate": "55.00",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        teacher = Teacher.objects.get(last_name="Smith")
        self.assertIn(self.lang_en, teacher.languages.all())

    def test_list_teachers(self):
        resp = self.client.get("/api/teachers/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 2)

    def test_filter_active(self):
        resp = self.client.get("/api/teachers/", {"is_active": "true"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["last_name"], "Durand")
