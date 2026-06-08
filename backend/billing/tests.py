"""Tests de l'app `billing` : numérotation, totaux, encaissements, RBAC, heures."""

from datetime import datetime, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from courses.models import Course
from languages.models import Language
from scheduling.models import Session
from students.models import Student
from teachers.models import Teacher

from .models import Invoice, InvoiceLine, Payment

User = get_user_model()


class InvoiceTests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username="staff_bill", password="pwd12345", role=User.Role.STAFF
        )
        self.teacher_user = User.objects.create_user(
            username="teacher_bill", password="pwd12345", role=User.Role.TEACHER
        )
        self.client.force_authenticate(user=self.staff)
        self.student = Student.objects.create(first_name="Léa", last_name="Bernard")
        self.today = timezone.localdate()

    def test_create_invoice_generates_number_and_total(self):
        resp = self.client.post(
            "/api/invoices/",
            {
                "student": self.student.id,
                "due_date": (self.today + timedelta(days=30)).isoformat(),
                "status": "sent",
                "lines": [
                    {"label": "Forfait Anglais B1", "quantity": "1", "unit_price": "300.00"},
                    {"label": "Frais d'inscription", "quantity": "1", "unit_price": "50.00"},
                ],
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(resp.data["number"].startswith("FAC-"))
        self.assertEqual(Decimal(resp.data["total"]), Decimal("350.00"))
        self.assertEqual(Decimal(resp.data["balance"]), Decimal("350.00"))
        self.assertEqual(resp.data["payment_status"], "unpaid")

    def test_payment_marks_invoice_paid(self):
        invoice = Invoice.objects.create(
            student=self.student,
            due_date=self.today + timedelta(days=10),
            status=Invoice.Status.SENT,
        )
        InvoiceLine.objects.create(
            invoice=invoice, label="Cours", quantity=1, unit_price=Decimal("200.00")
        )
        resp = self.client.post(
            "/api/payments/",
            {"invoice": invoice.id, "amount": "200.00", "method": "card"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        invoice.refresh_from_db()
        self.assertEqual(invoice.status, Invoice.Status.PAID)

    def test_partial_payment_keeps_sent(self):
        invoice = Invoice.objects.create(
            student=self.student,
            due_date=self.today + timedelta(days=10),
            status=Invoice.Status.SENT,
        )
        InvoiceLine.objects.create(
            invoice=invoice, label="Cours", quantity=1, unit_price=Decimal("200.00")
        )
        self.client.post(
            "/api/payments/",
            {"invoice": invoice.id, "amount": "80.00", "method": "cash"},
            format="json",
        )
        invoice.refresh_from_db()
        self.assertEqual(invoice.status, Invoice.Status.SENT)
        self.assertEqual(invoice.payment_status, "partial")

    def test_overdue_detection(self):
        invoice = Invoice.objects.create(
            student=self.student,
            issue_date=self.today - timedelta(days=40),
            due_date=self.today - timedelta(days=10),
            status=Invoice.Status.SENT,
        )
        InvoiceLine.objects.create(
            invoice=invoice, label="Cours", quantity=1, unit_price=Decimal("100.00")
        )
        self.assertTrue(invoice.is_overdue)

    def test_invoice_numbers_increment(self):
        i1 = Invoice.objects.create(
            student=self.student, due_date=self.today, issue_date=self.today
        )
        i2 = Invoice.objects.create(
            student=self.student, due_date=self.today, issue_date=self.today
        )
        self.assertNotEqual(i1.number, i2.number)

    def test_teacher_cannot_create_invoice(self):
        self.client.force_authenticate(user=self.teacher_user)
        resp = self.client.post(
            "/api/invoices/",
            {"student": self.student.id, "due_date": self.today.isoformat()},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_negative_payment_rejected(self):
        invoice = Invoice.objects.create(
            student=self.student, due_date=self.today, status=Invoice.Status.SENT
        )
        resp = self.client.post(
            "/api/payments/",
            {"invoice": invoice.id, "amount": "-10.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class TeacherHoursTests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username="staff_hours", password="pwd12345", role=User.Role.STAFF
        )
        self.client.force_authenticate(user=self.staff)
        self.lang = Language.objects.create(name="Anglais", code="en")
        self.course = Course.objects.create(
            title="Anglais", language=self.lang, level="A1",
            capacity_min=1, capacity_max=10,
        )
        self.teacher = Teacher.objects.create(
            first_name="Paul", last_name="Durand", hourly_rate=Decimal("50.00")
        )
        tz = timezone.get_current_timezone()
        Session.objects.create(
            course=self.course, teacher=self.teacher,
            start=timezone.make_aware(datetime(2026, 6, 10, 9), tz),
            end=timezone.make_aware(datetime(2026, 6, 10, 11), tz),
        )
        Session.objects.create(
            course=self.course, teacher=self.teacher,
            start=timezone.make_aware(datetime(2026, 6, 11, 9), tz),
            end=timezone.make_aware(datetime(2026, 6, 11, 10), tz),
        )

    def test_teacher_hours_report(self):
        resp = self.client.get("/api/billing/teacher-hours/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        row = resp.data[0]
        self.assertEqual(row["total_hours"], 3.0)
        self.assertEqual(Decimal(row["amount"]), Decimal("150.00"))
