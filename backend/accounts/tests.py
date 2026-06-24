"""Tests de l'app `accounts` : flux JWT + endpoint /api/auth/me/."""

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthFlowTests(APITestCase):
    """Vérifie l'obtention d'un token JWT et l'accès au profil courant."""

    def setUp(self):
        self.password = "s3cretpwd!"
        self.user = User.objects.create_user(
            username="testuser",
            email="test@linguacampus.test",
            password=self.password,
            role=User.Role.TEACHER,
            phone="+33102030405",
        )

    def test_obtain_token(self):
        """POST /api/auth/token/ renvoie access + refresh."""
        url = reverse("token_obtain_pair")
        resp = self.client.post(
            url, {"username": "testuser", "password": self.password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)

    def test_me_requires_auth(self):
        """GET /api/auth/me/ sans token renvoie 401."""
        resp = self.client.get(reverse("auth_me"))
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_with_token(self):
        """GET /api/auth/me/ avec un token JWT renvoie le profil courant."""
        token_resp = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "testuser", "password": self.password},
            format="json",
        )
        access = token_resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        resp = self.client.get(reverse("auth_me"))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["username"], "testuser")
        self.assertEqual(resp.data["role"], User.Role.TEACHER)
        self.assertEqual(resp.data["role_display"], "Enseignant")
        # Champs exposés pour les portails personnels (pivot du cloisonnement UI).
        self.assertIn("student_id", resp.data)
        self.assertIn("teacher_id", resp.data)

    def test_me_exposes_linked_profile_ids(self):
        """`/auth/me` renvoie l'id de la fiche métier rattachée au compte."""
        from teachers.models import Teacher

        teacher = Teacher.objects.create(
            user=self.user, first_name="Paul", last_name="Durand"
        )
        self.client.force_authenticate(user=self.user)
        resp = self.client.get(reverse("auth_me"))
        self.assertEqual(resp.data["teacher_id"], teacher.id)
        self.assertIsNone(resp.data["student_id"])


class DashboardStatsRBACTests(APITestCase):
    """Les indicateurs financiers/assiduité ne fuitent pas vers les non-managers."""

    def setUp(self):
        self.staff = User.objects.create_user(
            username="staff_stats", password="pwd12345", role=User.Role.STAFF
        )
        self.student = User.objects.create_user(
            username="student_stats", password="pwd12345", role=User.Role.STUDENT
        )

    def test_management_sees_financial_kpis(self):
        self.client.force_authenticate(user=self.staff)
        resp = self.client.get(reverse("stats_dashboard"))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data["revenue_month"])
        self.assertIsNotNone(resp.data["unpaid_total"])

    def test_student_does_not_see_financial_kpis(self):
        self.client.force_authenticate(user=self.student)
        resp = self.client.get(reverse("stats_dashboard"))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        # KPI non sensibles toujours présents…
        self.assertIn("sessions_today", resp.data)
        # …mais finance & assiduité masquées.
        self.assertIsNone(resp.data["revenue_month"])
        self.assertIsNone(resp.data["unpaid_total"])
        self.assertIsNone(resp.data["attendance_rate"])
