"""Tests de l'app `students` : API authentifiée (création, listing, filtre)."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Student

User = get_user_model()


class StudentAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="staff_student", password="pwd12345", role=User.Role.STAFF
        )
        self.client.force_authenticate(user=self.user)
        Student.objects.create(
            first_name="Léa", last_name="Bernard", status=Student.Status.ACTIF
        )
        Student.objects.create(
            first_name="Tom", last_name="Petit", status=Student.Status.PROSPECT
        )

    def test_create_student(self):
        resp = self.client.post(
            "/api/students/",
            {
                "first_name": "Marie",
                "last_name": "Curie",
                "email": "marie@example.test",
                "status": "prospect",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Student.objects.filter(last_name="Curie").exists())

    def test_list_students(self):
        resp = self.client.get("/api/students/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 2)

    def test_filter_by_status(self):
        resp = self.client.get("/api/students/", {"status": "prospect"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["last_name"], "Petit")

    def test_search(self):
        resp = self.client.get("/api/students/", {"search": "Bernard"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)
