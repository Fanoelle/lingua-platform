"""
Commande de management : `python manage.py seed_demo`.

Crée des données de démonstration de façon IDEMPOTENTE :
- un superuser `admin` / `admin` ;
- un utilisateur de démonstration par rôle métier.

La commande est conçue pour être ÉTENDUE par la vague 2 : il suffira d'ajouter
de nouvelles fonctions `seed_*` (apprenants, enseignants, cours, langues...) et
de les appeler depuis `handle()`. Chaque fonction doit rester idempotente
(utiliser `get_or_create` / vérifier l'existence avant création).
"""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

User = get_user_model()

# Mot de passe commun aux comptes de démonstration (hors superuser admin).
DEMO_PASSWORD = "demo12345"

# Utilisateurs de démo : un par rôle.
DEMO_USERS = [
    {
        "username": "secretariat",
        "email": "secretariat@linguacampus.test",
        "first_name": "Sophie",
        "last_name": "Martin",
        "role": User.Role.STAFF,
        "phone": "+33100000001",
    },
    {
        "username": "enseignant",
        "email": "enseignant@linguacampus.test",
        "first_name": "Paul",
        "last_name": "Durand",
        "role": User.Role.TEACHER,
        "phone": "+33100000002",
    },
    {
        "username": "apprenant",
        "email": "apprenant@linguacampus.test",
        "first_name": "Léa",
        "last_name": "Bernard",
        "role": User.Role.STUDENT,
        "phone": "+33100000003",
    },
    {
        "username": "parent",
        "email": "parent@linguacampus.test",
        "first_name": "Karim",
        "last_name": "Benali",
        "role": User.Role.PARENT,
        "phone": "+33100000004",
    },
    {
        "username": "direction",
        "email": "direction@linguacampus.test",
        "first_name": "Claire",
        "last_name": "Dubois",
        "role": User.Role.DIRECTION,
        "phone": "+33100000005",
    },
]


class Command(BaseCommand):
    help = "Crée des données de démonstration (superuser + utilisateurs par rôle)."

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("Seed des comptes de démonstration"))

        seed_superuser(self)
        seed_demo_users(self)

        # === Domaine — Phase 1 (socle) ==================================== #
        seed_languages(self)
        seed_courses(self)
        seed_students(self)
        seed_teachers(self)
        seed_link_demo_profiles(self)
        # === Domaine — Phases 2 & 3 (exploitation & finance) ============== #
        seed_institute(self)
        seed_rooms(self)
        seed_tariffs(self)
        seed_enrollments(self)
        seed_sessions(self)
        seed_attendances(self)
        seed_invoices(self)
        seed_pedagogy(self)
        # ================================================================== #

        self.stdout.write(self.style.SUCCESS("Seed terminé."))


# --------------------------------------------------------------------------- #
# Fonctions de seed (idempotentes) — séparées pour faciliter l'extension.
# --------------------------------------------------------------------------- #
def seed_superuser(command: BaseCommand) -> None:
    """Crée le superuser admin/admin s'il n'existe pas déjà."""
    if User.objects.filter(username="admin").exists():
        command.stdout.write("  superuser 'admin' déjà présent — ignoré.")
        return

    User.objects.create_superuser(
        username="admin",
        email="admin@linguacampus.test",
        password="admin",
        role=User.Role.ADMIN,
        first_name="Admin",
        last_name="LinguaCampus",
    )
    command.stdout.write(command.style.SUCCESS("  superuser 'admin' créé (admin/admin)."))


def seed_demo_users(command: BaseCommand) -> None:
    """Crée un utilisateur de démonstration par rôle (idempotent)."""
    for data in DEMO_USERS:
        user, created = User.objects.get_or_create(
            username=data["username"],
            defaults={
                "email": data["email"],
                "first_name": data["first_name"],
                "last_name": data["last_name"],
                "role": data["role"],
                "phone": data["phone"],
                "is_active": True,
            },
        )
        if created:
            user.set_password(DEMO_PASSWORD)
            user.save(update_fields=["password"])
            command.stdout.write(
                command.style.SUCCESS(
                    f"  utilisateur '{user.username}' créé (rôle: {user.role})."
                )
            )
        else:
            command.stdout.write(f"  utilisateur '{user.username}' déjà présent — ignoré.")


# --------------------------------------------------------------------------- #
# Seed du domaine métier (langues, cours, apprenants, enseignants).
# Toutes les fonctions sont idempotentes (get_or_create / vérif d'existence).
# --------------------------------------------------------------------------- #

# Langues proposées par l'institut.
DEMO_LANGUAGES = [
    {"name": "Anglais", "code": "en"},
    {"name": "Français", "code": "fr"},
    {"name": "Espagnol", "code": "es"},
    {"name": "Allemand", "code": "de"},
]

# Cours à différents niveaux et types (référencés par code langue).
DEMO_COURSES = [
    {
        "title": "Anglais débutant",
        "language_code": "en",
        "level": "A1",
        "course_type": "collectif",
        "capacity_min": 4,
        "capacity_max": 12,
    },
    {
        "title": "Anglais intermédiaire",
        "language_code": "en",
        "level": "B1",
        "course_type": "collectif",
        "capacity_min": 4,
        "capacity_max": 10,
    },
    {
        "title": "Anglais des affaires (intensif)",
        "language_code": "en",
        "level": "B2",
        "course_type": "intensif",
        "capacity_min": 2,
        "capacity_max": 8,
    },
    {
        "title": "Espagnol en ligne",
        "language_code": "es",
        "level": "A2",
        "course_type": "en_ligne",
        "capacity_min": 1,
        "capacity_max": 15,
    },
    {
        "title": "Allemand individuel",
        "language_code": "de",
        "level": "C1",
        "course_type": "individuel",
        "capacity_min": 1,
        "capacity_max": 1,
    },
    {
        "title": "Français langue étrangère",
        "language_code": "fr",
        "level": "A2",
        "course_type": "presentiel",
        "capacity_min": 5,
        "capacity_max": 14,
    },
]

# Apprenants de démo, dont des prospects (volet CRM minimal).
DEMO_STUDENTS = [
    {"first_name": "Léa", "last_name": "Bernard", "email": "lea.bernard@demo.test",
     "native_language": "Français", "current_level": "B1", "status": "actif"},
    {"first_name": "Tom", "last_name": "Petit", "email": "tom.petit@demo.test",
     "native_language": "Français", "current_level": "A2", "status": "actif"},
    {"first_name": "Marie", "last_name": "Curie", "email": "marie.curie@demo.test",
     "native_language": "Polonais", "current_level": "C1", "status": "en_pause"},
    {"first_name": "Hans", "last_name": "Müller", "email": "hans.muller@demo.test",
     "native_language": "Allemand", "current_level": "", "status": "prospect"},
    {"first_name": "Sofia", "last_name": "Garcia", "email": "sofia.garcia@demo.test",
     "native_language": "Espagnol", "current_level": "", "status": "prospect"},
    {"first_name": "John", "last_name": "Smith", "email": "john.smith@demo.test",
     "native_language": "Anglais", "current_level": "A1", "status": "prospect"},
    {"first_name": "Amina", "last_name": "Diallo", "email": "amina.diallo@demo.test",
     "native_language": "Français", "current_level": "B2", "status": "diplome"},
    {"first_name": "Luca", "last_name": "Rossi", "email": "luca.rossi@demo.test",
     "native_language": "Italien", "current_level": "A2", "status": "abandon"},
]

# Enseignants de démo (langues référencées par code).
DEMO_TEACHERS = [
    {"first_name": "Paul", "last_name": "Durand", "email": "paul.durand@demo.test",
     "language_codes": ["en", "es"], "qualifications": "Master FLE, CELTA",
     "hourly_rate": "45.00"},
    {"first_name": "Emma", "last_name": "Schmidt", "email": "emma.schmidt@demo.test",
     "language_codes": ["de", "en"], "qualifications": "Doctorat en linguistique",
     "hourly_rate": "60.00"},
    {"first_name": "Carlos", "last_name": "Lopez", "email": "carlos.lopez@demo.test",
     "language_codes": ["es"], "qualifications": "DELE examinateur",
     "hourly_rate": "40.00"},
]


def seed_languages(command: BaseCommand) -> None:
    """Crée les langues de démonstration (idempotent)."""
    from languages.models import Language

    for data in DEMO_LANGUAGES:
        _, created = Language.objects.get_or_create(
            code=data["code"],
            defaults={"name": data["name"], "is_active": True},
        )
        verb = "créée" if created else "déjà présente — ignorée"
        command.stdout.write(f"  langue '{data['name']}' {verb}.")


def seed_courses(command: BaseCommand) -> None:
    """Crée les cours de démonstration (idempotent, clé : intitulé)."""
    from courses.models import Course
    from languages.models import Language

    for data in DEMO_COURSES:
        try:
            language = Language.objects.get(code=data["language_code"])
        except Language.DoesNotExist:
            command.stdout.write(
                command.style.WARNING(
                    f"  langue '{data['language_code']}' absente — cours "
                    f"'{data['title']}' ignoré."
                )
            )
            continue
        _, created = Course.objects.get_or_create(
            title=data["title"],
            defaults={
                "language": language,
                "level": data["level"],
                "course_type": data["course_type"],
                "capacity_min": data["capacity_min"],
                "capacity_max": data["capacity_max"],
                "is_active": True,
            },
        )
        verb = "créé" if created else "déjà présent — ignoré"
        command.stdout.write(f"  cours '{data['title']}' {verb}.")


def seed_students(command: BaseCommand) -> None:
    """Crée les apprenants de démonstration (idempotent, clé : e-mail)."""
    from students.models import Student

    for data in DEMO_STUDENTS:
        _, created = Student.objects.get_or_create(
            email=data["email"],
            defaults={
                "first_name": data["first_name"],
                "last_name": data["last_name"],
                "native_language": data["native_language"],
                "current_level": data["current_level"],
                "status": data["status"],
            },
        )
        verb = "créé" if created else "déjà présent — ignoré"
        command.stdout.write(
            f"  apprenant '{data['first_name']} {data['last_name']}' {verb}."
        )


def seed_link_demo_profiles(command: BaseCommand) -> None:
    """Rattache les comptes de démo `apprenant`/`enseignant` à une fiche métier.

    Sans ce lien, le cloisonnement par utilisateur ne rend rien (l'apprenant de
    démo ne « possède » aucune donnée). On relie idempotemment le compte
    `apprenant` au premier apprenant et `enseignant` au premier enseignant.
    """
    from students.models import Student
    from teachers.models import Teacher

    learner = User.objects.filter(username="apprenant").first()
    if learner and not Student.objects.filter(user=learner).exists():
        student = Student.objects.order_by("id").first()
        if student:
            student.user = learner
            student.save(update_fields=["user"])
            command.stdout.write(f"  compte 'apprenant' relié à {student}.")

    teacher_user = User.objects.filter(username="enseignant").first()
    if teacher_user and not Teacher.objects.filter(user=teacher_user).exists():
        teacher = Teacher.objects.order_by("id").first()
        if teacher:
            teacher.user = teacher_user
            teacher.save(update_fields=["user"])
            command.stdout.write(f"  compte 'enseignant' relié à {teacher}.")


def seed_teachers(command: BaseCommand) -> None:
    """Crée les enseignants de démonstration (idempotent, clé : e-mail)."""
    from languages.models import Language
    from teachers.models import Teacher

    for data in DEMO_TEACHERS:
        teacher, created = Teacher.objects.get_or_create(
            email=data["email"],
            defaults={
                "first_name": data["first_name"],
                "last_name": data["last_name"],
                "qualifications": data["qualifications"],
                "hourly_rate": data["hourly_rate"],
                "is_active": True,
            },
        )
        if created:
            langs = Language.objects.filter(code__in=data["language_codes"])
            teacher.languages.set(langs)
        verb = "créé" if created else "déjà présent — ignoré"
        command.stdout.write(
            f"  enseignant '{data['first_name']} {data['last_name']}' {verb}."
        )


# --------------------------------------------------------------------------- #
# Seed Phases 2 & 3 : salles, paramètres, inscriptions, séances, présences,
# tarifs, factures. Toutes idempotentes.
# --------------------------------------------------------------------------- #

DEMO_ROOMS = [
    {"name": "Salle 101", "capacity": 12, "equipment": "Vidéoprojecteur, tableau blanc",
     "location": "Bâtiment A, 1er étage"},
    {"name": "Salle 102", "capacity": 8, "equipment": "Tableau interactif",
     "location": "Bâtiment A, 1er étage"},
    {"name": "Salle 204", "capacity": 16, "equipment": "Vidéoprojecteur, visioconférence",
     "location": "Bâtiment B, 2e étage"},
]

DEMO_TARIFFS = [
    {"name": "Forfait trimestriel collectif", "mode": "package", "amount": "300.00"},
    {"name": "Cours individuel (heure)", "mode": "session", "amount": "45.00"},
    {"name": "Abonnement mensuel illimité", "mode": "subscription", "amount": "180.00"},
    {"name": "Frais d'inscription", "mode": "session", "amount": "50.00"},
]


def seed_institute(command: BaseCommand) -> None:
    """Crée/charge les réglages uniques de l'institut (idempotent)."""
    from institute.models import InstituteSettings

    settings_obj = InstituteSettings.load()
    command.stdout.write(
        f"  paramètres de l'institut prêts (devise {settings_obj.currency})."
    )


def seed_rooms(command: BaseCommand) -> None:
    """Crée les salles de démonstration (idempotent, clé : nom)."""
    from institute.models import Room

    for data in DEMO_ROOMS:
        _, created = Room.objects.get_or_create(
            name=data["name"],
            defaults={
                "capacity": data["capacity"],
                "equipment": data["equipment"],
                "location": data["location"],
                "is_active": True,
            },
        )
        verb = "créée" if created else "déjà présente — ignorée"
        command.stdout.write(f"  salle '{data['name']}' {verb}.")


def seed_tariffs(command: BaseCommand) -> None:
    """Crée la grille tarifaire de démonstration (idempotent, clé : intitulé)."""
    from billing.models import Tariff

    for data in DEMO_TARIFFS:
        _, created = Tariff.objects.get_or_create(
            name=data["name"],
            defaults={
                "mode": data["mode"],
                "amount": data["amount"],
                "is_active": True,
            },
        )
        verb = "créé" if created else "déjà présent — ignoré"
        command.stdout.write(f"  tarif '{data['name']}' {verb}.")


# Inscriptions de démo : (e-mail apprenant, intitulé cours, formule).
DEMO_ENROLLMENTS = [
    ("lea.bernard@demo.test", "Anglais intermédiaire", "package"),
    ("tom.petit@demo.test", "Anglais intermédiaire", "package"),
    ("marie.curie@demo.test", "Allemand individuel", "session"),
    ("amina.diallo@demo.test", "Français langue étrangère", "subscription"),
]


def seed_enrollments(command: BaseCommand) -> None:
    """Inscrit quelques apprenants à des cours (idempotent, clé : apprenant+cours)."""
    from courses.models import Course
    from scheduling.models import Enrollment
    from students.models import Student

    for email, course_title, mode in DEMO_ENROLLMENTS:
        student = Student.objects.filter(email=email).first()
        course = Course.objects.filter(title=course_title).first()
        if not (student and course):
            continue
        _, created = Enrollment.objects.get_or_create(
            student=student,
            course=course,
            defaults={"pricing_mode": mode, "status": Enrollment.Status.ACTIVE},
        )
        verb = "créée" if created else "déjà présente — ignorée"
        command.stdout.write(
            f"  inscription {student.first_name} → {course_title} {verb}."
        )


def _week_anchor():
    """Lundi de la semaine courante + helper pour des séances déterministes."""
    from datetime import datetime, timedelta

    from django.utils import timezone

    today = timezone.localdate()
    monday = today - timedelta(days=today.weekday())
    tz = timezone.get_current_timezone()

    def at(day_offset, hour, minute=0):
        d = monday + timedelta(days=day_offset)
        return timezone.make_aware(datetime(d.year, d.month, d.day, hour, minute), tz)

    return at


def seed_sessions(command: BaseCommand) -> None:
    """Crée des séances de la semaine (idempotent, clé : cours + début)."""
    from courses.models import Course
    from institute.models import Room
    from scheduling.models import Session
    from teachers.models import Teacher

    at = _week_anchor()

    def find_course(title):
        return Course.objects.filter(title=title).first()

    def find_teacher(email):
        return Teacher.objects.filter(email=email).first()

    def find_room(name):
        return Room.objects.filter(name=name).first()

    # (cours, enseignant, salle, jour_offset, h_début, h_fin)
    plan = [
        ("Anglais intermédiaire", "paul.durand@demo.test", "Salle 101", 0, 9, 11),
        ("Anglais intermédiaire", "paul.durand@demo.test", "Salle 101", 2, 9, 11),
        ("Allemand individuel", "emma.schmidt@demo.test", "Salle 102", 1, 10, 12),
        ("Espagnol en ligne", "carlos.lopez@demo.test", None, 3, 14, 16),
        ("Français langue étrangère", "paul.durand@demo.test", "Salle 204", 4, 13, 15),
        # Séance passée (semaine précédente) pour alimenter présences / heures.
        ("Anglais intermédiaire", "paul.durand@demo.test", "Salle 101", -7, 9, 11),
    ]
    for title, t_email, room_name, day, h1, h2 in plan:
        course = find_course(title)
        if not course:
            continue
        start = at(day, h1)
        _, created = Session.objects.get_or_create(
            course=course,
            start=start,
            defaults={
                "teacher": find_teacher(t_email),
                "room": find_room(room_name) if room_name else None,
                "end": at(day, h2),
                "status": Session.Status.CONFIRMED,
            },
        )
        verb = "créée" if created else "déjà présente — ignorée"
        command.stdout.write(f"  séance '{title}' {start:%d/%m %H:%M} {verb}.")


def seed_attendances(command: BaseCommand) -> None:
    """Pointe les présences des séances passées (idempotent, clé : séance+apprenant)."""
    from django.utils import timezone

    from scheduling.models import Attendance, Enrollment, Session

    now = timezone.now()
    past_sessions = Session.objects.filter(end__lt=now)
    created_count = 0
    for session in past_sessions:
        enrolled = Enrollment.objects.filter(
            course=session.course, status=Enrollment.Status.ACTIVE
        ).select_related("student")
        for idx, enr in enumerate(enrolled):
            # Alterne quelques statuts pour des KPI d'assiduité réalistes.
            status = (
                Attendance.Status.ABSENT
                if idx % 5 == 4
                else Attendance.Status.LATE
                if idx % 5 == 3
                else Attendance.Status.PRESENT
            )
            _, created = Attendance.objects.get_or_create(
                session=session,
                student=enr.student,
                defaults={"status": status},
            )
            created_count += int(created)
    command.stdout.write(f"  présences passées : {created_count} enregistrée(s).")


def seed_invoices(command: BaseCommand) -> None:
    """Émet une facture par inscription active (idempotent, clé : inscription)."""
    from datetime import timedelta
    from decimal import Decimal

    from django.utils import timezone

    from billing.models import Invoice, InvoiceLine, Payment
    from scheduling.models import Enrollment

    today = timezone.localdate()
    enrollments = Enrollment.objects.filter(
        status=Enrollment.Status.ACTIVE
    ).select_related("student", "course")

    for idx, enr in enumerate(enrollments):
        invoice, created = Invoice.objects.get_or_create(
            enrollment=enr,
            defaults={
                "student": enr.student,
                "issue_date": today - timedelta(days=20),
                "due_date": today + timedelta(days=10),
                "status": Invoice.Status.SENT,
            },
        )
        if not created:
            command.stdout.write(f"  facture {invoice.number} déjà présente — ignorée.")
            continue

        InvoiceLine.objects.create(
            invoice=invoice,
            label=f"Inscription — {enr.course.title}",
            quantity=Decimal("1"),
            unit_price=Decimal("300.00"),
        )
        # Une facture sur deux est encaissée (l'autre reste impayée pour le KPI).
        if idx % 2 == 0:
            Payment.objects.create(
                invoice=invoice, amount=Decimal("300.00"), method=Payment.Method.CARD
            )
            invoice.recompute_status()
        command.stdout.write(f"  facture {invoice.number} créée pour {enr.student}.")


def seed_pedagogy(command: BaseCommand) -> None:
    """Données de démonstration de la Phase 4 (§ 3.7), idempotentes.

    Pour chaque cours ayant des inscrits actifs : une évaluation notée, des
    points de progression par compétence, un passage de niveau et une
    attestation pour le premier apprenant.
    """
    from datetime import timedelta
    from decimal import Decimal

    from django.utils import timezone

    from courses.models import Course
    from pedagogy.models import (
        Certificate,
        Evaluation,
        EvaluationResult,
        LevelChange,
        Skill,
        SkillAssessment,
    )
    from scheduling.models import Enrollment

    today = timezone.localdate()
    cert_seq = 0

    for course in Course.objects.filter(is_active=True):
        active = list(
            Enrollment.objects.filter(
                course=course, status=Enrollment.Status.ACTIVE
            ).select_related("student")
        )
        if not active:
            continue

        evaluation, _ = Evaluation.objects.get_or_create(
            course=course,
            title="Évaluation de mi-parcours",
            defaults={
                "kind": Evaluation.Kind.TEST,
                "date": today - timedelta(days=14),
                "max_score": Decimal("20"),
            },
        )

        for idx, enr in enumerate(active):
            student = enr.student
            # Note réaliste : alterne autour de la moyenne.
            score = Decimal("12") + Decimal(idx % 6)
            EvaluationResult.objects.get_or_create(
                evaluation=evaluation,
                student=student,
                defaults={"score": min(score, Decimal("20"))},
            )
            # Progression : un point par compétence au niveau du cours.
            for skill in (
                Skill.ORAL_EXPRESSION,
                Skill.WRITTEN_EXPRESSION,
                Skill.ORAL_COMPREHENSION,
            ):
                SkillAssessment.objects.get_or_create(
                    student=student,
                    skill=skill,
                    date=today - timedelta(days=14),
                    defaults={"level": course.level},
                )

        # Premier apprenant du cours : passage de niveau + attestation.
        first = active[0].student
        if not LevelChange.objects.filter(student=first).exists():
            LevelChange.objects.create(
                student=first,
                from_level=first.current_level or "",
                to_level=course.level,
                date=today - timedelta(days=7),
                reason="Progression validée en mi-parcours.",
            )
        if not Certificate.objects.filter(student=first, course=course).exists():
            cert_seq += 1
            Certificate.objects.create(
                student=first,
                course=course,
                kind=Certificate.Kind.LEVEL,
                level=course.level,
                reference=f"ATT-{today.year}-{cert_seq:04d}",
                issue_date=today,
                mention="Attestation de niveau délivrée pour la démonstration.",
            )

    command.stdout.write("  pédagogie : évaluations, progression et attestations créées.")
