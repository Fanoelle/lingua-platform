# LinguaCampus — Backend (API)

API REST de la plateforme de gestion d'institut de langues, en **Django + Django
REST Framework**. Authentification **JWT**, base **SQLite** par défaut en dev,
**PostgreSQL** activable via variables d'environnement.

> Phase 1 — vague 1 : **Comptes & socle** (modèle User à rôles, JWT, routeur
> d'API extensible, seed de démonstration).

## Prérequis

- Python 3.10+

## Installation & démarrage (dev)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env          # optionnel en dev (valeurs par défaut prévues)

python manage.py migrate      # crée la base SQLite et applique les migrations
python manage.py seed_demo    # données de démonstration (idempotent)
python manage.py runserver    # http://localhost:8000/
```

- API : http://localhost:8000/api/
- Admin Django : http://localhost:8000/admin/ (compte `admin` / `admin`)

## Comptes de démonstration

| Identifiant   | Mot de passe | Rôle        |
|---------------|--------------|-------------|
| `admin`       | `admin`      | admin (superuser) |
| `secretariat` | `demo12345`  | staff       |
| `enseignant`  | `demo12345`  | teacher     |
| `apprenant`   | `demo12345`  | student     |
| `parent`      | `demo12345`  | parent      |
| `direction`   | `demo12345`  | direction   |

## Endpoints disponibles

| Méthode | URL                        | Description                          | Auth |
|---------|----------------------------|--------------------------------------|------|
| POST    | `/api/auth/token/`         | Obtenir access + refresh (JWT)       | non  |
| POST    | `/api/auth/token/refresh/` | Rafraîchir l'access token            | non  |
| GET     | `/api/auth/me/`            | Profil de l'utilisateur courant      | oui  |

### Ressources du domaine (Phase 1 — vague 2)

Tous les endpoints ci-dessous exposent le CRUD complet (`GET`/`POST`/`PUT`/`PATCH`/`DELETE`)
via `ModelViewSet`, sont paginés (`PAGE_SIZE=20`) et nécessitent un token JWT.

| URL               | Filtres (`filterset_fields`)                | Recherche (`?search=`)                          | Tri (`?ordering=`)                          |
|-------------------|---------------------------------------------|-------------------------------------------------|---------------------------------------------|
| `/api/languages/` | `is_active`, `code`                         | `name`, `code`                                  | `name`, `code`, `id`                        |
| `/api/courses/`   | `language`, `level`, `course_type`, `is_active` | `title`, `description`                      | `title`, `level`, `capacity_max`, `id`      |
| `/api/students/`  | `status`, `current_level`, `native_language`, `user` | `first_name`, `last_name`, `email`, `phone` | `last_name`, `first_name`, `created_at`, `id` |
| `/api/teachers/`  | `is_active`, `languages`, `user`            | `first_name`, `last_name`, `email`, `phone`, `qualifications` | `last_name`, `first_name`, `hourly_rate`, `id` |

Exemples :

```bash
# Lister les prospects (volet CRM)
curl "http://localhost:8000/api/students/?status=prospect" -H "Authorization: Bearer <ACCESS>"

# Rechercher un cours intensif
curl "http://localhost:8000/api/courses/?search=intensif" -H "Authorization: Bearer <ACCESS>"

# Cours de niveau B1, triés par intitulé
curl "http://localhost:8000/api/courses/?level=B1&ordering=title" -H "Authorization: Bearer <ACCESS>"
```

Exemple :

```bash
curl -X POST http://localhost:8000/api/auth/token/ \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}'

curl http://localhost:8000/api/auth/me/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

## Tests

```bash
python manage.py test
python manage.py check
```

## PostgreSQL (optionnel)

Définir `DATABASE_URL` ou les variables `POSTGRES_*` dans `.env`, ou lancer la
stack Docker (postgres + redis) :

```bash
docker compose up -d        # depuis backend/
```

## Structure (vague 1)

```
backend/
├── config/            # projet Django
│   ├── settings.py    # config (env, DB, DRF, JWT, CORS, i18n)
│   ├── urls.py        # admin + /api/
│   └── api_urls.py    # routeur DRF extensible + endpoints auth
├── accounts/          # app comptes (User à rôles)
│   ├── models.py      # User(AbstractUser) + role + phone
│   ├── serializers.py
│   ├── views.py       # /api/auth/me/
│   ├── admin.py
│   └── management/commands/seed_demo.py
├── manage.py
├── requirements.txt
├── .env.example
├── Dockerfile
└── docker-compose.yml
```

## Domaine métier (vague 2)

Les apps de domaine (`languages`, `courses`, `students`, `teachers`) sont
branchées via les sections balisées `=== Domaine (... vague 2) ===` :

1. `config/settings.py` → `INSTALLED_APPS`
2. `config/api_urls.py` → enregistrement des ViewSets sur le `router`
3. `accounts/management/commands/seed_demo.py` → fonctions de seed idempotentes

Chaque app suit la même structure que `accounts` :

```
<app>/
├── models.py        # modèle(s) du domaine
├── serializers.py   # serializer DRF
├── views.py         # ModelViewSet (filterset_fields / search_fields / ordering_fields)
├── admin.py         # enregistrement admin (list_display + filtres)
├── apps.py
├── tests.py         # tests API (création / listing / filtre)
└── migrations/
```

Notes de modélisation :

- Les niveaux **CECRL** (`A1`…`C2`) sont définis une seule fois dans
  `courses.models.CECRLLevel` et réutilisés par `students.current_level`.
- `Student.user` et `Teacher.user` sont des FK **nullables** (`on_delete=SET_NULL`)
  vers `accounts.User` : un prospect ou un enseignant peut exister sans compte.
- `Course.language` utilise `on_delete=PROTECT` pour empêcher la suppression
  d'une langue encore référencée par un cours.
- Le statut `prospect` de `Student` couvre le **volet CRM minimal**.
