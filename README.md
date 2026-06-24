# LinguaCampus — Plateforme de gestion d'un institut de langues

> Application web **full-stack** couvrant le cycle de vie complet d'un apprenant —
> de l'inscription à la délivrance d'une attestation — avec gestion du planning,
> de la facturation et du suivi pédagogique.

![Django](https://img.shields.io/badge/Django-5.2-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/Django_REST_Framework-A30000?logo=django&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-84%20passing-16A34A)

Plateforme web de gestion administrative, pédagogique et financière d'un institut de
cours de langue. Voir le cahier des charges complet dans [`docs/`](docs/).

> Nom de travail « LinguaCampus » — modifiable.

## ✨ En bref

Un produit de gestion **réaliste**, pas une simple démo CRUD :

- 🔐 **Authentification JWT** et **autorisations fines par rôle** (RBAC), avec
  **cloisonnement des données par utilisateur** (un enseignant ne voit que ses
  séances, un apprenant que ses propres données).
- 📅 **Planning** en vues semaine/mois avec **détection automatique des conflits**
  (salle, enseignant, apprenant) et **liste d'attente** automatique sur cours complet.
- 💶 **Facturation** complète : factures, encaissements multi-modes, échéances,
  relances, et **génération de documents PDF** (factures, reçus, attestations).
- 🎓 **Suivi pédagogique** : évaluations, **progression par compétence (CECRL)**,
  passages de niveau et délivrance d'attestations.
- 📊 **Tableaux de bord** (remplissage, revenus, impayés, assiduité) et
  **exports tableur (CSV)** pour la direction.
- 🧑‍🎓 **Portails dédiés** apprenant et enseignant (« Mon espace »).
- ✅ **84 tests automatisés** côté backend (sécurité, logique métier, génération PDF).

## 🖼️ Captures d'écran

> _Remplacez les liens ci-dessous par vos propres captures (déposez-les dans
> `docs/screenshots/`). Astuce : montrez 3–4 écrans clés qui donnent envie._

| Tableau de bord | Planning & conflits |
|:---:|:---:|
| ![Tableau de bord](docs/screenshots/dashboard.png) | ![Planning](docs/screenshots/planning.png) |

| Fiche apprenant & progression | Facturation |
|:---:|:---:|
| ![Fiche apprenant](docs/screenshots/apprenant.png) | ![Facturation](docs/screenshots/facturation.png) |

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
| 3 — Finance | Facturation | Factures (lignes), **encaissements** par mode, échéances, statut auto, **PDF (facture/reçu/relance)** | ✅ |
| 3 — Finance | Relevés d'heures | Agrégation des heures par enseignant (base de rémunération), **export CSV** | ✅ |
| 4 — Pédagogie | Évaluations | Tests / examens / devoirs avec résultats notés | ✅ |
| 4 — Pédagogie | Progression | Suivi **par compétence** (oral/écrit/compréhension), **passage de niveau CECRL** | ✅ |
| 4 — Pédagogie | Attestations | Délivrance et **génération PDF** d'attestations / certificats | ✅ |
| 5 — Pilotage | Tableau de bord | KPI réels (remplissage, revenus, impayés, assiduité, CECRL), **exports CSV** | ✅ |
| 5 — Pilotage | Portails | Espaces dédiés **apprenant** et **enseignant** (« Mon espace ») | ✅ |

> **Avancement : ~94 % du cahier des charges.** Les phases 1 à 4 sont livrées et
> testées ; la Phase 5 l'est en majeure partie.

### Reste à faire

- **Notifications par e-mail** (rappels de cours, échéances) : la génération des
  documents et la détection des retards sont faites ; le branchement d'un serveur
  SMTP pour l'envoi automatique reste à câbler.
- **Pilotage avancé** : comparaisons par enseignant/langue, taux d'abandon.
- **Responsive mobile** : menu latéral escamotable sur petits écrans.

### Sécurité (RBAC + cloisonnement)

Deux niveaux d'autorisation, appliqués côté API :

1. **Par rôle** (`accounts.permissions.RoleBasedPermission`) : chaque ViewSet
   déclare `read_roles` / `write_roles`. Exemple : la facturation est en écriture
   pour l'administrateur et le secrétariat, en lecture pour la direction ; les
   paramètres de l'institut ne sont modifiables que par l'administrateur.
2. **Par utilisateur** (`accounts.scoping`) : au-delà du rôle, chaque requête est
   filtrée pour ne renvoyer **que les lignes qui concernent l'utilisateur** — un
   enseignant ne voit que ses séances et ses apprenants, un apprenant que ses
   propres inscriptions, factures et résultats. Le rôle réel est dérivé du backend
   via `/api/auth/me/` (jamais choisi côté client).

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
