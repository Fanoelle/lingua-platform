"""Exports tableur (CSV) de l'app `billing` (§ 3.10 — « export au format tableur »).

Utilise le module standard ``csv`` (aucune dépendance). Les fichiers sont
encodés en UTF-8 avec BOM pour un rendu correct des accents dans Excel, et le
séparateur point-virgule (convention FR).
"""

from __future__ import annotations

import csv
import io


def build_csv(header: list[str], rows: list[list]) -> bytes:
    """Sérialise un tableau en CSV (UTF-8-BOM, séparateur « ; »)."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";")
    writer.writerow(header)
    writer.writerows(rows)
    # BOM pour qu'Excel reconnaisse l'UTF-8 et affiche les accents.
    return ("﻿" + buffer.getvalue()).encode("utf-8")


def invoices_csv(invoices) -> bytes:
    """Export de la liste des factures (numéro, apprenant, montants, statut)."""
    header = [
        "Numéro",
        "Apprenant",
        "Émission",
        "Échéance",
        "Statut",
        "Total",
        "Réglé",
        "Solde",
        "En retard",
    ]
    rows = []
    for inv in invoices:
        rows.append(
            [
                inv.number,
                str(inv.student),
                inv.issue_date.isoformat() if inv.issue_date else "",
                inv.due_date.isoformat() if inv.due_date else "",
                inv.get_status_display(),
                f"{inv.total:.2f}",
                f"{inv.total_paid:.2f}",
                f"{inv.balance:.2f}",
                "oui" if inv.is_overdue else "non",
            ]
        )
    return build_csv(header, rows)


def teacher_hours_csv(rows: list[dict]) -> bytes:
    """Export du relevé d'heures enseignants."""
    header = [
        "Enseignant",
        "Séances",
        "Heures",
        "Taux horaire",
        "Montant",
    ]
    out = [
        [
            r["teacher"],
            r["sessions_count"],
            f"{r['total_hours']:.2f}",
            r["hourly_rate"],
            r["amount"],
        ]
        for r in rows
    ]
    return build_csv(header, out)
