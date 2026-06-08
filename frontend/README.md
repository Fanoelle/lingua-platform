# Campus — Frontend

Portail web de la plateforme de gestion d'institut de langues.
**Stack :** Next.js (App Router) · TypeScript · Tailwind CSS · composants type shadcn/ui · lucide-react.

## Démarrage

```bash
npm install
cp .env.local.example .env.local   # ajuster NEXT_PUBLIC_API_URL si besoin
npm run dev                         # http://localhost:3000
```

Le backend Django doit exposer l'API sur `http://localhost:8000/api`
(auth JWT : `POST /auth/token/`, `POST /auth/token/refresh/`).

## Scripts

| Commande         | Rôle                          |
|------------------|-------------------------------|
| `npm run dev`    | Serveur de développement      |
| `npm run build`  | Build de production           |
| `npm run start`  | Sert le build de production   |
| `npm run lint`   | ESLint (next/core-web-vitals) |
| `npm run typecheck` | Vérification TypeScript    |

## Structure

```
app/
  layout.tsx              Layout racine (Inter, thème, AuthProvider)
  page.tsx                Redirige vers /dashboard
  login/page.tsx          Page de connexion (JWT)
  (portal)/
    layout.tsx            Garde + barre latérale + top-bar (partagé)
    dashboard/page.tsx    Tableau de bord (grille bento, KPIs factices)
components/
  ui/                     Primitives (button, card, badge, input, table)
  layout/                 sidebar, topbar, role-switcher
  dashboard/kpi-card.tsx  Carte KPI réutilisable (statut + tendance)
  theme-provider, theme-toggle, auth-guard
hooks/use-auth.tsx        Contexte d'authentification / rôle courant
lib/
  api.ts                  Client API + JWT (stockage, refresh)
  nav.ts                  Navigation centralisée, filtrée par rôle
  roles.ts                Rôles & libellés
  utils.ts                cn() (clsx + tailwind-merge)
```

## Design system

Tokens définis dans `app/globals.css` (variables CSS, HSL) et exposés via
`tailwind.config.ts` en couleurs sémantiques (`primary`, `success`, `accent`,
`warning`, `danger`). **Mode sombre** via la classe `.dark` (next-themes).
La couleur n'est jamais le seul vecteur d'information : statuts et badges sont
toujours doublés d'un libellé et/ou d'une icône.

## Authentification (Phase 1)

Garde côté client : les routes du groupe `(portal)` exigent un jeton JWT
(`AuthGuard`). Les jetons sont stockés en `localStorage` ; le client API
rafraîchit automatiquement le jeton d'accès expiré (401) via le refresh token.
Le sélecteur de profil de la top-bar permet de prévisualiser la navigation
selon chaque rôle (le rôle réel viendra du backend en vague 2).
