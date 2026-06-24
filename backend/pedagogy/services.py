"""Services de l'app `pedagogy` : génération du PDF d'attestation (§ 3.7).

Rendu autonome via ReportLab (pur Python, aucune dépendance système), pour
produire un document A4 sobre reprenant l'identité de l'institut.
"""

from __future__ import annotations

import io

from django.utils import timezone
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from institute.models import InstituteSettings

from .models import Certificate

# Palette « Gold sur fond sombre » (alignée sur le frontend). Le bandeau
# d'en-tête reste anthracite pour un texte lisible ; l'or sert d'accent.
_BRAND = HexColor("#b8860b")  # bronze/or profond (accents)
_HEADER_BG = HexColor("#1f1b16")  # anthracite chaud (fond d'en-tête)
_GOLD = HexColor("#d4af37")  # or clair (filets, titres d'en-tête)
_INK = HexColor("#1f2937")
_MUTED = HexColor("#6b7280")


def render_certificate_pdf(certificate: Certificate) -> bytes:
    """Produit le PDF d'une attestation et renvoie les octets du document."""
    settings = InstituteSettings.load()
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    # — En-tête : identité de l'institut (bandeau anthracite + filet doré) —
    pdf.setFillColor(_HEADER_BG)
    pdf.rect(0, height - 28 * mm, width, 28 * mm, fill=1, stroke=0)
    pdf.setFillColor(_GOLD)
    pdf.rect(0, height - 29 * mm, width, 1 * mm, fill=1, stroke=0)
    pdf.setFillColor(_GOLD)
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(20 * mm, height - 18 * mm, settings.name or "Institut de langues")
    if settings.address:
        pdf.setFillColor(HexColor("#ffffff"))
        pdf.setFont("Helvetica", 9)
        pdf.drawString(
            20 * mm, height - 24 * mm, settings.address.replace("\n", " ")
        )

    # — Titre du document —
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 24)
    title = certificate.get_kind_display()
    pdf.drawCentredString(width / 2, height - 60 * mm, title)

    pdf.setStrokeColor(_GOLD)
    pdf.setLineWidth(1.5)
    pdf.line(60 * mm, height - 64 * mm, width - 60 * mm, height - 64 * mm)

    # — Corps —
    student = certificate.student
    student_name = f"{student.first_name} {student.last_name}".strip()
    lines = [
        ("Nous attestons que", 13, _MUTED),
        (student_name, 18, _INK),
    ]
    y = height - 88 * mm
    for text, size, color in lines:
        pdf.setFillColor(color)
        pdf.setFont("Helvetica-Bold" if size >= 18 else "Helvetica", size)
        pdf.drawCentredString(width / 2, y, text)
        y -= (size + 6)

    # Phrase contextuelle selon le type d'attestation.
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica", 12)
    if certificate.kind == Certificate.Kind.LEVEL and certificate.level:
        body = f"a atteint le niveau {certificate.level} du Cadre européen (CECRL)"
    elif certificate.course_id:
        body = f"a suivi le cours « {certificate.course.title} »"
    else:
        body = "a participé aux activités de l'institut"
    pdf.drawCentredString(width / 2, y - 4 * mm, body)

    if certificate.mention:
        pdf.setFillColor(_MUTED)
        pdf.setFont("Helvetica-Oblique", 11)
        pdf.drawCentredString(width / 2, y - 16 * mm, certificate.mention)

    # — Pied : référence, date, signature —
    pdf.setFillColor(_MUTED)
    pdf.setFont("Helvetica", 10)
    issue = certificate.issue_date or timezone.localdate()
    pdf.drawString(20 * mm, 30 * mm, f"Référence : {certificate.reference}")
    pdf.drawString(20 * mm, 24 * mm, f"Délivrée le : {issue:%d/%m/%Y}")

    pdf.setFont("Helvetica", 10)
    pdf.drawRightString(width - 20 * mm, 36 * mm, "Pour l'institut,")
    pdf.setStrokeColor(_MUTED)
    pdf.line(width - 70 * mm, 26 * mm, width - 20 * mm, 26 * mm)
    pdf.drawRightString(
        width - 20 * mm, 22 * mm, settings.legal_name or settings.name or ""
    )

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def certificate_filename(certificate: Certificate) -> str:
    """Nom de fichier suggéré pour le téléchargement."""
    return f"attestation-{certificate.reference}.pdf"
