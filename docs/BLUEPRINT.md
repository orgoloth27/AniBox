# Blueprint Agence Web — Architecture & Méthode Réutilisable

Ce document capitalise tout ce qui a été construit et validé sur **AniBox** (projet laboratoire) pour livrer rapidement des sites web professionnels, sécurisés et administrables par des clients non-techniques (boulangeries, galeries d'art, artisans, PME).

---

## 1. Règle d'or d'infrastructure : 1 Client = 1 Stack Dédiée

Pour garantir une autonomie totale et une cession propre si le client souhaite reprendre la main un jour :

| Ressource | Règle | Remise au client |
|---|---|---|
| **Code source** | 1 dépôt GitHub dédié | Transfert ou accès propriétaire GitHub |
| **Base de données & Auth & Images** | 1 compte Supabase créé pour le client (1 projet) | Identifiants remis via gestionnaire de mots de passe |
| **Hébergement** | 1 projet Vercel relié au dépôt GitHub | Déploiement auto sur `main`, transférable |
| **Emails** | Resend (domaine agence `noreply@tonagence.fr` ou domaine client vérifié DNS) | Clé API séparée ou configuration DNS client |

> **Point de vigilance — Pause 7 jours sur Supabase Free :**
> Sur le plan gratuit, Supabase met en pause une base de données après **7 jours sans requête**.
> - **Option A (site vitrine petit budget)** : ajouter un ping léger automatique tous les 3 jours (ex. Vercel Schedule appelant `/api/health`).
> - **Option B (site critique / offre maintenance)** : passer sur Supabase Pro (~25 $/mois) facturé au client ou inclus dans le forfait maintenance.

---

## 2. Stack Technique Standard

- **Frontend / Fullstack** : Next.js (App Router) + React + TypeScript + Tailwind CSS
- **Design System** : `shadcn/ui` (`components.json`, `src/components/ui/*`, toasts `sonner`)
- **Base de données, Auth & Médias** : Supabase (Postgres + Row Level Security + Storage)
- **Emails transactionnels** : Resend (`src/lib/email.ts`)
- **Validation serveur** : Zod sur toutes les routes API
- **SEO technique** : `metadata` / OpenGraph (`src/app/layout.tsx`), `src/app/sitemap.ts`, `src/app/robots.ts`

---

## 3. Briques Réutilisables Validées

Toutes ces briques sont isolées pour être copiées directement dans un futur starter client :

### A. Rôles & Protection `/admin`
- Table `public.profiles` liée à `auth.users` via trigger `handle_new_user()`.
- Fonction Postgres `public.is_admin()` (`SECURITY DEFINER`, `set search_path = ''`, exécutable uniquement par `authenticated`).
- Politiques RLS empêchant toute auto-promotion au rôle `admin`.
- Helper serveur `src/lib/auth-admin.ts` (`requireAdmin()`) appelé en tête de `src/app/admin/page.tsx` et de chaque route `/api/admin/*`.
- Protection anti-verrouillage : un admin ne peut pas se retirer son propre rôle ni supprimer son propre compte.

### B. Gestion de contenu & Images (sans coder)
- Table singleton `public.site_settings` (nom du site, bannière d'annonce activable/désactivable, visuel) lisible publiquement, modifiable par `admin` uniquement.
- Bucket Storage public `site-assets` (lecture publique, écriture `admin` uniquement).
- Route `/api/admin/upload` avec triple validation : type MIME, taille max 5 Mo, vérification des *magic bytes* binaires.
- Pour un client métier (ex. boulangerie ou galerie), on duplique simplement ce modèle pour créer ses tables métier (`products`, `events`, `artworks`) et un onglet dédié dans `/admin`.

### C. Formulaire `/contact` + Anti-spam Serverless + Resend
- Table `public.contact_messages` (`INSERT` public, lecture/modification/suppression `admin` uniquement).
- **Double anti-spam sans CAPTCHA** :
  1. Champ invisible *honeypot* (`website`) : si rempli par un robot, réponse 200 silencieuse sans enregistrement ni email.
  2. Rate-limit serverless via RPC Postgres `check_contact_rate_limit(ip_hash, email)` : max 3 messages / 10 min par IP hashée (SHA-256 salé) ou email.
- **Notification email Resend** :
  - Phase test : `onboarding@resend.dev` → envoie uniquement à l'adresse du compte Resend.
  - Phase production client : valider soit un domaine agence unique (`noreply@tonagence.fr`), soit le domaine du client (2-3 enregistrements DNS SPF/DKIM).

---

## 4. Variables d'Environnement

| Variable | Visibilité | Rôle |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Publique | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publique | Clé publique (protégée par RLS) |
| `NEXT_PUBLIC_SITE_URL` | Publique | URL finale du site (SEO, sitemap, OpenGraph) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Serveur uniquement** | Suppression de comptes admin (optionnelle pour un site vitrine) |
| `RESEND_API_KEY` | **Serveur uniquement** | Clé API Resend |
| `RESEND_FROM_EMAIL` | **Serveur uniquement** | Expéditeur validé (ex. `Site <noreply@domaine.fr>`) |
| `ADMIN_CONTACT_EMAIL` | **Serveur uniquement** | Destinataire des messages du formulaire `/contact` |

> **Interdiction absolue** : ne jamais préfixer `SUPABASE_SERVICE_ROLE_KEY` ou `RESEND_API_KEY` par `NEXT_PUBLIC_`, et ne jamais les importer dans un composant `'use client'`.

---

## 5. Checklist de Lancement d'un Nouveau Projet Client

1. **Cadrage** : envoyer `docs/Brief-Client-Site-Web.docx` au client et valider le contenu, le style et les accès.
2. **Infrastructure** : créer le repo GitHub, le compte/projet Supabase du client, le projet Vercel et stocker les identifiants dans le gestionnaire de mots de passe.
3. **Base de données** : appliquer les migrations SQL (`profiles`, `site_settings`, `contact_messages`, bucket `site-assets` + tables métier du client) et vérifier **0 alerte critique** dans Supabase Advisors.
4. **Configuration Auth** : renseigner `Site URL` et `Redirect URLs` dans Supabase Auth, créer le compte admin du client et passer son `role = 'admin'`.
5. **Configuration Emails & Domaine** : brancher le nom de domaine sur Vercel, configurer les variables d'environnement et vérifier l'envoi d'un email réel via `/contact`.
6. **Vérifications Qualité & Sécurité (avant livraison)** :
   - Vérifications mécaniques : `npx tsc --noEmit`, `npm run lint`, `npm run build` (0 erreur).
   - Contre-vérification technique indépendante (RLS, secrets, routes admin).
   - Test utilisateur en aveugle dans un navigateur sur l'URL de production (0 erreur console, 0 4xx/5xx, responsive).
7. **Livraison & Remise des clés** : courte démo de 15 min du `/admin` au client + remise du coffre d'identifiants + proposition du forfait maintenance optionnel.


---

## 8. Pipelines & Scripts d'automatisation

- **CI GitHub Actions** (`.github/workflows/ci.yml`) : sur chaque push ou PR vers `main`, exécute automatiquement `npm run typecheck`, `npm run lint`, `npm run check:security` et `npm run build`.
- **Audit pré-déploiement** (`scripts/agency-check.mjs`) :
  - `npm run check:security` : vérifie qu'aucun secret (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) n'est exposé en `NEXT_PUBLIC_` ou importé dans un composant `'use client'`, et contrôle la présence des gardes `server-only`.
  - `npm run check:env` : vérifie `.env.local` + ping HTTP vers Supabase (`site_settings`).
  - `npm run check:all` : chaîne complète `typecheck` + `lint` + `check:security` + `build`.
- **Bootstrap d'un nouveau site client** (`scripts/new-client.ps1`) :
  ```powershell
  .\scripts\new-client.ps1 -ClientSlug "boulangerie-dupont" -SiteName "Boulangerie Dupont"
  ```
  Crée le dépôt privé client depuis le template `orgoloth27/agency-starter`, clone le projet, génère `.env.local`, installe les dépendances et lance `npm run check:all`.
- **Anti-pause Supabase Free** (`vercel.json` + `/api/health`) : un schedule Vercel appelle `GET /api/health` tous les 3 jours pour éviter la mise en pause automatique après 7 jours d'inactivité.
