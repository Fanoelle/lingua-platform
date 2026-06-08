# LinguaCampus — Plateforme de gestion d'un institut de langues

Plateforme web de gestion administrative, pédagogique et financière d'un institut de
cours de langue. Voir le cahier des charges complet dans [`docs/`](docs/).

> Nom de travail « LinguaCampus » — modifiable.

## Architecture

Monorepo en deux parties :

- **`backend/`** — API REST en **Django + Django REST Framework** (PostgreSQL en production,
  SQLite par défaut en développement). Authentification par rôles (RBAC).
- **`frontend/`** — Application web **Next.js + TypeScript + Tailwind CSS** (composants
  type shadcn/ui), portails par rôle.

## Avancement par phases

| Phase | Domaine | Contenu | État |
|-------|---------|---------|------|
| 1 — Socle | Comptes & rôles | Administrateur, Secrétariat, Enseignant, Apprenant, Parent, Direction | ✅ |
| 1 — Socle | Apprenants / CRM | Fiches apprenants, prospects | ✅ |
| 1 — Socle | Enseignants | Fiches, langues enseignées, taux | ✅ |
| 1 — Socle | Catalogue | Langues, cours, niveaux CECRL (A1–C2) | ✅ |
| 2 — Exploitation | Paramétrage | Identité de l'institut, salles (capacité & équipement), grille tarifaire | ✅ |
| 2 — Exploitation | Inscriptions | Inscription à un cours, **liste d'attente** auto, conditions tarifaires (formule, réduction, bourse) | ✅ |
| 2 — Exploitation | Planning | Calendrier semaine/jour, **détection de conflits** (salle, enseignant, apprenant) | ✅ |
| 2 — Exploitation | Présences | Feuille de présence (présent / absent / retard / justifiée) | ✅ |
| 3 — Finance | Facturation | Factures (lignes), **encaissements** par mode, échéances, statut auto | ✅ |
| 3 — Finance | Relevés d'heures | Agrégation des heures par enseignant (base de rémunération) | ✅ |
| 5 — Pilotage | Tableau de bord | KPI réels (remplissage, revenus, impayés, assiduité, CECRL) | ✅ |

> Phase 4 (évaluations, progression par compétence, attestations) et le volet
> notifications / relances de la Phase 5 restent à implémenter.

### Reste à faire (écarts identifiés en revue)

- **Relances automatiques** des factures en retard (le retard est détecté et
  affiché ; l'envoi de relances programmées reste à brancher).
- **Reçus & export PDF** des factures (nécessite une dépendance type
  `weasyprint` / `reportlab`).
- **Cloisonnement par utilisateur** (un enseignant ne voit que ses propres
  séances/présences) : le RBAC par rôle est en place, le filtrage objet-par-objet
  reste à ajouter quand l'identité réelle par utilisateur sera câblée côté portail.
- **Évaluations & attestations** (Phase 4).

### Sécurité (RBAC)

Les autorisations sont appliquées côté API via
`accounts.permissions.RoleBasedPermission` : chaque ViewSet déclare
`read_roles` / `write_roles`. Exemple : la facturation est en écriture pour
l'administrateur et le secrétariat, en lecture pour la direction ; les
paramètres de l'institut ne sont modifiables que par l'administrateur.

## Démarrage rapide

### Backend
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo      # données de démonstration
python manage.py runserver
```
API : http://localhost:8000/api/  · Admin : http://localhost:8000/admin/

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Interface : http://localhost:3000

## Convention d'API

- Base : `/api/`
- Auth : JWT (`/api/auth/token/`, `/api/auth/token/refresh/`), profil courant `/api/auth/me/`
- **Phase 1** : `/api/students/`, `/api/teachers/`, `/api/courses/`, `/api/languages/`
- **Phase 2** :
  - `/api/rooms/`, `/api/institute/settings/` (paramétrage)
  - `/api/enrollments/` (inscriptions, liste d'attente automatique)
  - `/api/sessions/` + `/api/sessions/calendar/?from=&to=` (feed calendrier, conflits annotés)
    + `/api/sessions/check-conflicts/` (contrôle a priori)
  - `/api/attendances/` + `/api/attendances/for-session/<id>/` (feuille de présence)
- **Phase 3** :
  - `/api/tariffs/`, `/api/invoices/` (lignes imbriquées), `/api/payments/`
  - `/api/billing/teacher-hours/?from=&to=` (relevé d'heures)
- **Pilotage** : `/api/stats/dashboard/` (KPI agrégés)

Comptes de démo (après `seed_demo`) : `admin/admin`, et un compte par rôle
(`secretariat`, `enseignant`, `apprenant`, `parent`, `direction`) au mot de
passe `demo12345`.
