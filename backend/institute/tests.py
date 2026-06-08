"""Tests de l'app `institute` : salles, réglages singleton et RBAC."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import InstituteSettings, Room

User = get_user_model()


class RoomAPITests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username="staff_inst", password="pwd12345", role=User.Role.STAFF
        )
        self.teacher = User.objects.create_user(
            username="teacher_inst", password="pwd12345", role=User.Role.TEACHER
        )
        Room.objects.create(name="Salle 101", capacity=12)

    def test_staff_can_create_room(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.post(
            "/api/rooms/",
            {"name": "Salle 202", "capacity": 8, "equipment": "Vidéoprojecteur"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Room.objects.filter(name="Salle 202").exists())

    def test_teacher_cannot_create_room(self):
        self.client.force_authenticate(user=self.teacher)
        resp = self.client.post(
            "/api/rooms/", {"name": "Salle X", "capacity": 5}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_teacher_can_read_rooms(self):
        self.client.force_authenticate(user=self.teacher)
        resp = self.client.get("/api/rooms/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)

    def test_invalid_capacity_rejected(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.post(
            "/api/rooms/", {"name": "Salle 0", "capacity": 0}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class InstituteSettingsAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="admin_inst", password="pwd12345", role=User.Role.ADMIN
        )
        self.staff = User.objects.create_user(
            username="staff_set", password="pwd12345", role=User.Role.STAFF
        )

    def test_settings_singleton_autocreated_on_read(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.get("/api/institute/settings/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(InstituteSettings.objects.count(), 1)

    def test_admin_can_update_settings(self):
        self.client.force_authenticate(user=self.admin)
        resp = self.client.patch(
            "/api/institute/settings/",
            {"name": "Institut Lumière", "currency": "CHF"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(InstituteSettings.load().name, "Institut Lumière")
        # Toujours un seul enregistrement (singleton).
        self.assertEqual(InstituteSettings.objects.count(), 1)

    def test_staff_cannot_update_settings(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.patch(
            "/api/institute/settings/", {"name": "Hack"}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
