"""Détection des conflits de planification (§ 3.4).

Trois types de conflits sont signalés :
  * **salle**      — deux séances non annulées dans la même salle se chevauchent ;
  * **enseignant** — un même enseignant est affecté à deux séances qui se chevauchent ;
  * **apprenant**  — un apprenant inscrit (actif) à deux cours dont les séances
    se chevauchent.

Les conflits salle/enseignant sont *bloquants* (levés en validation) car ils
relèvent d'une double réservation physique. Les conflits apprenant sont
*signalés* (non bloquants) et exposés à l'interface pour mise en évidence.
"""

from __future__ import annotations

from .models import Enrollment, Session


def intervals_overlap(a_start, a_end, b_start, b_end) -> bool:
    """Vrai si les intervalles [a_start, a_end) et [b_start, b_end) se chevauchent."""
    return a_start < b_end and b_start < a_end


def _active_qs():
    """Séances pertinentes pour les conflits (hors annulées)."""
    return Session.objects.exclude(status=Session.Status.CANCELLED)


def hard_conflicts(session: Session, *, exclude_pk=None) -> dict[str, list[Session]]:
    """Conflits bloquants (salle, enseignant) pour une séance candidate.

    ``session`` peut être non encore sauvegardée. ``exclude_pk`` permet d'ignorer
    la séance elle-même lors d'une mise à jour.
    """
    result: dict[str, list[Session]] = {"room": [], "teacher": []}
    if not (session.start and session.end) or session.end <= session.start:
        return result

    exclude_pk = exclude_pk if exclude_pk is not None else session.pk

    # Fenêtre candidate : on ne récupère que les séances qui chevauchent en temps.
    overlapping = (
        _active_qs()
        .filter(start__lt=session.end, end__gt=session.start)
        .exclude(pk=exclude_pk)
        .select_related("course", "teacher", "room")
    )

    for other in overlapping:
        if session.room_id and other.room_id == session.room_id:
            result["room"].append(other)
        if session.teacher_id and other.teacher_id == session.teacher_id:
            result["teacher"].append(other)
    return result


def student_conflicts(session: Session, *, exclude_pk=None) -> list[dict]:
    """Conflits *apprenant* (non bloquants) pour une séance candidate.

    Un apprenant inscrit (actif) au cours de la séance et également inscrit à un
    autre cours dont une séance chevauche la fenêtre est en conflit.
    """
    if not (session.start and session.end) or session.end <= session.start:
        return []
    if not session.course_id:
        return []

    exclude_pk = exclude_pk if exclude_pk is not None else session.pk

    # Apprenants actifs du cours de cette séance.
    student_ids = set(
        Enrollment.objects.filter(
            course_id=session.course_id, status=Enrollment.Status.ACTIVE
        ).values_list("student_id", flat=True)
    )
    if not student_ids:
        return []

    # Séances chevauchantes d'AUTRES cours.
    overlapping = (
        _active_qs()
        .filter(start__lt=session.end, end__gt=session.start)
        .exclude(pk=exclude_pk)
        .exclude(course_id=session.course_id)
        .select_related("course")
    )
    overlapping = list(overlapping)
    if not overlapping:
        return []

    other_course_ids = {s.course_id for s in overlapping}
    # Apprenants de notre séance également inscrits (actifs) à ces autres cours.
    clashes = Enrollment.objects.filter(
        student_id__in=student_ids,
        course_id__in=other_course_ids,
        status=Enrollment.Status.ACTIVE,
    ).select_related("student", "course")

    conflicts: list[dict] = []
    for enr in clashes:
        for sess in overlapping:
            if sess.course_id == enr.course_id:
                conflicts.append(
                    {
                        "student_id": enr.student_id,
                        "student": str(enr.student),
                        "course": str(sess.course),
                        "session_id": sess.pk,
                    }
                )
    return conflicts


def detect_conflicts(session: Session, *, exclude_pk=None) -> dict:
    """Synthèse complète des conflits pour une séance (salle, enseignant, apprenant)."""
    hard = hard_conflicts(session, exclude_pk=exclude_pk)
    students = student_conflicts(session, exclude_pk=exclude_pk)
    return {
        "room": [
            {"session_id": s.pk, "label": str(s)} for s in hard["room"]
        ],
        "teacher": [
            {"session_id": s.pk, "label": str(s)} for s in hard["teacher"]
        ],
        "students": students,
        "has_blocking": bool(hard["room"] or hard["teacher"]),
        "has_warning": bool(students),
    }


def annotate_conflicts(sessions: list[Session]) -> None:
    """Marque en mémoire les conflits (salle, enseignant, apprenant) d'un lot.

    Utilisé par le feed calendrier : chevauchements détectés en O(n²) sur une
    fenêtre bornée (quelques dizaines de séances). Une seule requête
    supplémentaire récupère les inscriptions actives des cours concernés pour
    déduire les conflits apprenant. Pose les attributs ``room_conflict``,
    ``teacher_conflict`` et ``student_conflict`` (booléens).
    """
    for s in sessions:
        s.room_conflict = False
        s.teacher_conflict = False
        s.student_conflict = False

    active = [s for s in sessions if s.status != Session.Status.CANCELLED]

    # Pré-calcule les apprenants actifs par cours présent dans la fenêtre.
    course_ids = {s.course_id for s in active}
    students_by_course: dict[int, set[int]] = {}
    if course_ids:
        for enr in Enrollment.objects.filter(
            course_id__in=course_ids, status=Enrollment.Status.ACTIVE
        ).values("course_id", "student_id"):
            students_by_course.setdefault(enr["course_id"], set()).add(
                enr["student_id"]
            )

    for i, a in enumerate(active):
        for b in active[i + 1 :]:
            if not intervals_overlap(a.start, a.end, b.start, b.end):
                continue
            if a.room_id and a.room_id == b.room_id:
                a.room_conflict = b.room_conflict = True
            if a.teacher_id and a.teacher_id == b.teacher_id:
                a.teacher_conflict = b.teacher_conflict = True
            # Conflit apprenant : un inscrit commun entre deux cours distincts.
            if a.course_id != b.course_id:
                sa = students_by_course.get(a.course_id, set())
                sb = students_by_course.get(b.course_id, set())
                if sa & sb:
                    a.student_conflict = b.student_conflict = True
