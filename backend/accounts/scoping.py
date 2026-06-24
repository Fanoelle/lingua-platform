"""
Cloisonnement des données par utilisateur (cahier des charges § 4 — « gestion
fine des droits par profil » ; § 3.2/3.7 — accès personnel des enseignants et
apprenants).

Le RBAC de :mod:`accounts.permissions` décide QUI peut atteindre un endpoint
(par rôle). Ce module décide QUELLES lignes un utilisateur donné peut voir une
fois l'accès accordé :

* les profils de **gestion** (admin, secrétariat, direction) voient tout ;
* un **enseignant** ne voit que ce qui le concerne (ses séances, ses présences,
  ses apprenants…) ;
* un **apprenant** ne voit que ses propres données (planning, factures…) ;
* un **parent** suivra ses enfants (relation non encore modélisée : aucun accès
  pour l'instant, plutôt que de tout exposer).

Les helpers résolvent la fiche métier (``Student`` / ``Teacher``) rattachée au
compte via le FK ``user`` et renvoient un queryset déjà filtré. Ils sont conçus
pour être appelés depuis ``get_queryset`` :

    def get_queryset(self):
        return scope_sessions(super().get_queryset(), self.request.user)
"""

from __future__ import annotations

from accounts.models import User

# Profils « back-office » : vue globale, pas de cloisonnement.
MANAGEMENT_ROLES = (User.Role.ADMIN, User.Role.STAFF, User.Role.DIRECTION)


def is_management(user) -> bool:
    """Vrai si l'utilisateur accède à l'ensemble des données (gestion)."""
    if not (user and user.is_authenticated):
        return False
    return user.is_superuser or getattr(user, "role", None) in MANAGEMENT_ROLES


def teacher_for(user):
    """Fiche ``Teacher`` rattachée au compte, ou ``None``."""
    from teachers.models import Teacher

    return Teacher.objects.filter(user=user).first()


def student_for(user):
    """Fiche ``Student`` rattachée au compte, ou ``None``."""
    from students.models import Student

    return Student.objects.filter(user=user).first()


def scope_sessions(qs, user):
    """Séances visibles par l'utilisateur.

    Enseignant → ses séances. Apprenant → les séances des cours où il est
    inscrit (actif). Gestion → tout.
    """
    if is_management(user):
        return qs
    from scheduling.models import Enrollment

    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        return qs.filter(teacher=teacher) if teacher else qs.none()
    if role == User.Role.STUDENT:
        student = student_for(user)
        if not student:
            return qs.none()
        return qs.filter(
            course__enrollments__student=student,
            course__enrollments__status=Enrollment.Status.ACTIVE,
        ).distinct()
    return qs.none()


def scope_enrollments(qs, user):
    """Inscriptions visibles. Enseignant → celles de ses cours ; apprenant →
    les siennes ; gestion → toutes."""
    if is_management(user):
        return qs
    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        if not teacher:
            return qs.none()
        return qs.filter(course__sessions__teacher=teacher).distinct()
    if role == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(student=student) if student else qs.none()
    return qs.none()


def scope_attendances(qs, user):
    """Présences visibles. Enseignant → celles de ses séances ; apprenant →
    les siennes ; gestion → toutes."""
    if is_management(user):
        return qs
    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        return qs.filter(session__teacher=teacher) if teacher else qs.none()
    if role == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(student=student) if student else qs.none()
    return qs.none()


def scope_students(qs, user):
    """Apprenants visibles. Enseignant → ceux inscrits à ses cours ; apprenant →
    son propre profil ; gestion → tous."""
    if is_management(user):
        return qs
    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        if not teacher:
            return qs.none()
        return qs.filter(
            enrollments__course__sessions__teacher=teacher
        ).distinct()
    if role == User.Role.STUDENT:
        return qs.filter(user=user)
    return qs.none()


def scope_teachers(qs, user):
    """Enseignants visibles. Enseignant → son propre profil ; gestion → tous."""
    if is_management(user):
        return qs
    if getattr(user, "role", None) == User.Role.TEACHER:
        return qs.filter(user=user)
    return qs.none()


def scope_invoices(qs, user):
    """Factures visibles. Apprenant → les siennes ; gestion → toutes."""
    if is_management(user):
        return qs
    if getattr(user, "role", None) == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(student=student) if student else qs.none()
    return qs.none()


def scope_payments(qs, user):
    """Encaissements visibles. Apprenant → ceux de ses factures ; gestion →
    tous."""
    if is_management(user):
        return qs
    if getattr(user, "role", None) == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(invoice__student=student) if student else qs.none()
    return qs.none()


# --------------------------------------------------------------------------- #
# Phase 4 — Pédagogie (§ 3.7)
# --------------------------------------------------------------------------- #


def scope_evaluations(qs, user):
    """Évaluations visibles. Enseignant → celles de ses cours ; apprenant →
    celles des cours où il est inscrit ; gestion → toutes."""
    if is_management(user):
        return qs
    from scheduling.models import Enrollment

    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        if not teacher:
            return qs.none()
        return qs.filter(course__sessions__teacher=teacher).distinct()
    if role == User.Role.STUDENT:
        student = student_for(user)
        if not student:
            return qs.none()
        return qs.filter(
            course__enrollments__student=student,
            course__enrollments__status=Enrollment.Status.ACTIVE,
        ).distinct()
    return qs.none()


def scope_evaluation_results(qs, user):
    """Résultats visibles. Enseignant → ceux de ses cours ; apprenant → les
    siens ; gestion → tous."""
    if is_management(user):
        return qs
    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        if not teacher:
            return qs.none()
        return qs.filter(
            evaluation__course__sessions__teacher=teacher
        ).distinct()
    if role == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(student=student) if student else qs.none()
    return qs.none()


def scope_student_records(qs, user):
    """Cloisonnement générique des données rattachées directement à un apprenant
    via le champ ``student`` (compétences, passages de niveau, attestations).

    Enseignant → apprenants inscrits à ses cours ; apprenant → les siennes ;
    gestion → toutes."""
    if is_management(user):
        return qs
    role = getattr(user, "role", None)
    if role == User.Role.TEACHER:
        teacher = teacher_for(user)
        if not teacher:
            return qs.none()
        return qs.filter(
            student__enrollments__course__sessions__teacher=teacher
        ).distinct()
    if role == User.Role.STUDENT:
        student = student_for(user)
        return qs.filter(student=student) if student else qs.none()
    return qs.none()
