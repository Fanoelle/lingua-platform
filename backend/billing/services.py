"""Services de l'app `billing` : génération PDF des factures et reçus (§ 3.8).

Rendu autonome via ReportLab (pur Python). Reprend l'identité de l'institut et
la devise paramétrée. Aucune dépendance système requise.
"""

from __future__ import annotations

import io
from decimal import Decimal

from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from institute.models import InstituteSettings

from .models import Invoice

# Palette « Gold sur fond sombre » : l'or sert d'accent (titres, soldes), mais
# le bandeau d'en-tête reste anthracite pour garder un texte blanc lisible.
_BRAND = HexColor("#b8860b")  # bronze/or profond (accents, montants)
_HEADER_BG = HexColor("#1f1b16")  # anthracite chaud (fond d'en-tête)
_GOLD = HexColor("#d4af37")  # or clair (filets, soulignés)
_INK = HexColor("#1f2937")
_MUTED = HexColor("#6b7280")
_LIGHT = HexColor("#f3f4f6")


def _money(value: Decimal, currency: str) -> str:
    """Formate un montant ``1 234,56 €`` (séparateur de milliers fine espace)."""
    q = Decimal(value).quantize(Decimal("0.01"))
    text = f"{q:,.2f}".replace(",", " ").replace(".", ",")
    return f"{text} {currency}"


def _header(pdf: canvas.Canvas, settings: InstituteSettings, width, height) -> None:
    pdf.setFillColor(_HEADER_BG)
    pdf.rect(0, height - 28 * mm, width, 28 * mm, fill=1, stroke=0)
    # Filet doré sous le bandeau, signature « prestige ».
    pdf.setFillColor(_GOLD)
    pdf.rect(0, height - 29 * mm, width, 1 * mm, fill=1, stroke=0)
    pdf.setFillColor(_GOLD)
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(20 * mm, height - 18 * mm, settings.name or "Institut de langues")
    if settings.address:
        pdf.setFillColor(HexColor("#ffffff"))
        pdf.setFont("Helvetica", 9)
        pdf.drawString(20 * mm, height - 24 * mm, settings.address.replace("\n", " "))


def _student_block(pdf, invoice, width, height) -> None:
    student = invoice.student
    pdf.setFillColor(_MUTED)
    pdf.setFont("Helvetica", 9)
    pdf.drawRightString(width - 20 * mm, height - 42 * mm, "Facturé à")
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawRightString(
        width - 20 * mm,
        height - 47 * mm,
        f"{student.first_name} {student.last_name}".strip(),
    )
    if student.email:
        pdf.setFont("Helvetica", 9)
        pdf.setFillColor(_MUTED)
        pdf.drawRightString(width - 20 * mm, height - 52 * mm, student.email)


def render_invoice_pdf(invoice: Invoice) -> bytes:
    """Produit le PDF d'une facture (lignes, totaux, solde)."""
    settings = InstituteSettings.load()
    currency = settings.currency or "EUR"
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    _header(pdf, settings, width, height)

    # Titre + métadonnées facture.
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 22)
    pdf.drawString(20 * mm, height - 44 * mm, "FACTURE")
    pdf.setFont("Helvetica", 10)
    pdf.setFillColor(_MUTED)
    pdf.drawString(20 * mm, height - 51 * mm, f"N° {invoice.number}")
    pdf.drawString(20 * mm, height - 56 * mm, f"Émise le {invoice.issue_date:%d/%m/%Y}")
    pdf.drawString(
        20 * mm, height - 61 * mm, f"Échéance : {invoice.due_date:%d/%m/%Y}"
    )

    _student_block(pdf, invoice, width, height)

    # Tableau des lignes.
    y = height - 78 * mm
    pdf.setFillColor(_LIGHT)
    pdf.rect(20 * mm, y - 2 * mm, width - 40 * mm, 8 * mm, fill=1, stroke=0)
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(22 * mm, y, "Désignation")
    pdf.drawRightString(width - 78 * mm, y, "Qté")
    pdf.drawRightString(width - 50 * mm, y, "P.U.")
    pdf.drawRightString(width - 22 * mm, y, "Total")

    pdf.setFont("Helvetica", 9)
    y -= 9 * mm
    for line in invoice.lines.all():
        pdf.setFillColor(_INK)
        pdf.drawString(22 * mm, y, line.label[:60])
        pdf.drawRightString(width - 78 * mm, y, f"{line.quantity:g}")
        pdf.drawRightString(width - 50 * mm, y, _money(line.unit_price, currency))
        pdf.drawRightString(width - 22 * mm, y, _money(line.line_total, currency))
        y -= 7 * mm
        if y < 50 * mm:  # saut de page si la facture est longue
            pdf.showPage()
            y = height - 30 * mm

    # Totaux.
    pdf.setStrokeColor(_MUTED)
    pdf.line(width - 90 * mm, y, width - 20 * mm, y)
    y -= 7 * mm
    pdf.setFont("Helvetica-Bold", 10)
    pdf.setFillColor(_INK)
    pdf.drawRightString(width - 50 * mm, y, "Total")
    pdf.drawRightString(width - 22 * mm, y, _money(invoice.total, currency))
    y -= 6 * mm
    pdf.setFont("Helvetica", 10)
    pdf.setFillColor(_MUTED)
    pdf.drawRightString(width - 50 * mm, y, "Réglé")
    pdf.drawRightString(width - 22 * mm, y, _money(invoice.total_paid, currency))
    y -= 6 * mm
    pdf.setFont("Helvetica-Bold", 11)
    pdf.setFillColor(_BRAND if invoice.balance <= 0 else colors.HexColor("#b91c1c"))
    pdf.drawRightString(width - 50 * mm, y, "Solde dû")
    pdf.drawRightString(width - 22 * mm, y, _money(invoice.balance, currency))

    if invoice.notes:
        pdf.setFillColor(_MUTED)
        pdf.setFont("Helvetica-Oblique", 9)
        pdf.drawString(20 * mm, 30 * mm, invoice.notes[:120])

    _footer(pdf, settings, width)
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def render_receipt_pdf(invoice: Invoice) -> bytes:
    """Produit un reçu attestant les encaissements d'une facture."""
    settings = InstituteSettings.load()
    currency = settings.currency or "EUR"
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    _header(pdf, settings, width, height)

    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 22)
    pdf.drawString(20 * mm, height - 44 * mm, "REÇU")
    pdf.setFont("Helvetica", 10)
    pdf.setFillColor(_MUTED)
    pdf.drawString(20 * mm, height - 51 * mm, f"Facture n° {invoice.number}")

    _student_block(pdf, invoice, width, height)

    y = height - 72 * mm
    pdf.setFillColor(_LIGHT)
    pdf.rect(20 * mm, y - 2 * mm, width - 40 * mm, 8 * mm, fill=1, stroke=0)
    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(22 * mm, y, "Date")
    pdf.drawString(60 * mm, y, "Mode de règlement")
    pdf.drawRightString(width - 22 * mm, y, "Montant")

    pdf.setFont("Helvetica", 9)
    y -= 9 * mm
    payments = invoice.payments.all()
    for p in payments:
        pdf.setFillColor(_INK)
        pdf.drawString(22 * mm, y, f"{p.received_at:%d/%m/%Y}")
        pdf.drawString(60 * mm, y, p.get_method_display())
        pdf.drawRightString(width - 22 * mm, y, _money(p.amount, currency))
        y -= 7 * mm

    if not payments:
        pdf.setFillColor(_MUTED)
        pdf.drawString(22 * mm, y, "Aucun encaissement enregistré.")
        y -= 7 * mm

    pdf.setStrokeColor(_MUTED)
    pdf.line(width - 90 * mm, y, width - 20 * mm, y)
    y -= 7 * mm
    pdf.setFont("Helvetica-Bold", 11)
    pdf.setFillColor(_BRAND)
    pdf.drawRightString(width - 50 * mm, y, "Total réglé")
    pdf.drawRightString(width - 22 * mm, y, _money(invoice.total_paid, currency))

    _footer(pdf, settings, width)
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def render_reminder_pdf(invoice: Invoice) -> bytes:
    """Produit une lettre de relance pour une facture impayée échue (§ 3.8)."""
    settings = InstituteSettings.load()
    currency = settings.currency or "EUR"
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    _header(pdf, settings, width, height)
    _student_block(pdf, invoice, width, height)

    pdf.setFillColor(_INK)
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(20 * mm, height - 50 * mm, "Relance de paiement")

    from django.utils import timezone

    today = timezone.localdate()
    pdf.setFont("Helvetica", 11)
    pdf.setFillColor(_INK)
    lines = [
        "Madame, Monsieur,",
        "",
        f"Sauf erreur de notre part, la facture {invoice.number} émise le "
        f"{invoice.issue_date:%d/%m/%Y}",
        f"et arrivée à échéance le {invoice.due_date:%d/%m/%Y} demeure impayée.",
        "",
        f"Le solde restant dû à ce jour s'élève à {_money(invoice.balance, currency)}.",
        "",
        "Nous vous remercions de bien vouloir procéder à son règlement dans les",
        "meilleurs délais. Si votre paiement a été effectué récemment, merci de",
        "ne pas tenir compte de ce courrier.",
        "",
        "Nous restons à votre disposition pour toute question.",
    ]
    y = height - 64 * mm
    for line in lines:
        pdf.drawString(20 * mm, y, line)
        y -= 7 * mm

    pdf.setFillColor(_MUTED)
    pdf.setFont("Helvetica", 10)
    pdf.drawString(20 * mm, y - 6 * mm, f"Fait le {today:%d/%m/%Y}.")

    _footer(pdf, settings, width)
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def _footer(pdf, settings: InstituteSettings, width) -> None:
    pdf.setFillColor(_MUTED)
    pdf.setFont("Helvetica", 8)
    parts = [settings.legal_name or settings.name or ""]
    if settings.email:
        parts.append(settings.email)
    if settings.phone:
        parts.append(settings.phone)
    pdf.drawCentredString(width / 2, 15 * mm, " · ".join(p for p in parts if p))


def invoice_filename(invoice: Invoice, kind: str = "facture") -> str:
    return f"{kind}-{invoice.number}.pdf"
