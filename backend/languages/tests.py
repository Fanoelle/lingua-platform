"""Tests de l'app `languages` : API authentifiée (création, listing, filtre)."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Language

User = get_user_model()


class LanguageAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="staff_lang", password="pwd12345", role=User.Role.STAFF
        )
        self.client.force_authenticate(user=self.user)
        Language.objects.create(name="Anglais", code="en")
        Language.objects.create(name="Espagnol", code="es", is_active=False)

    def test_create_language(self):
        resp = self.client.post(
            "/api/languages/", {"name": "Italien", "code": "it"}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Language.objects.filter(code="it").exists())

    def test_list_languages(self):
        resp = self.client.get("/api/languages/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 2)

    def test_filter_active(self):
        resp = self.client.get("/api/languages/", {"is_active": "true"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["code"], "en")

    def test_requires_auth(self):
        self.client.force_authenticate(user=None)
        resp = self.client.get("/api/languages/")
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
