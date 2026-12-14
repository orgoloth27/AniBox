# PROJECT_OPS — AniBox

> Fiche d'exploitation opérationnelle (zéro secret — aucun mot de passe, aucune clé API, aucun token ne doit figurer dans ce fichier).

## Identité & Production
- **URL Production** : `https://anibox-xi.vercel.app`
- **Dépôt GitHub** : `https://github.com/orgoloth27/AniBox` (branche `main`)
- **URL Admin** : `https://anibox-xi.vercel.app/admin`
- **Healthcheck / Keepalive** : `https://anibox-xi.vercel.app/api/health` (cron Vercel tous les 3 jours à 08:00 UTC dans `vercel.json`)

## Infrastructure & Services
- **Vercel** : projet `anibox` (`prj_WYM3qznKfLkJTi7KNYIUnqRzlxvB`, team `team_0We7el3mYxGL3vgXl2fXGe3L`, région `cdg1` Paris)
- **Supabase** : projet `nmqioroedbswtzprrjll` (`https://nmqioroedbswtzprrjll.supabase.co`, région EU)
- **Google OAuth** : Google Auth Platform (publié en Production, scopes basiques `email`, `profile`, `openid`)
- **Google Search Console** : propriété vérifiée (`anibox-xi.vercel.app`), `sitemap.xml` soumis
- **Resend** : notifications formulaire `/contact` (variables `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_CONTACT_EMAIL`)
- **Sentry** : prêt (`@sentry/nextjs` configuré via `NEXT_PUBLIC_SENTRY_DSN`, RGPD `sendDefaultPii: false`, sans Session Replay) — renseigner `NEXT_PUBLIC_SENTRY_DSN` dans Vercel pour activer
- **Monitoring Uptime** : pointer UptimeRobot / Better Stack Free sur `https://anibox-xi.vercel.app/api/health` (attendu `200`, `"ok": true`)
- **Coffre-fort accès** : dossier Bitwarden *AniBox*

## Commandes de vérification & audit
- `npm run typecheck` (`next typegen && tsc --noEmit`)
- `npm run lint`
- `npm run build`
- `npm run test:audit` (local) / `AUDIT_BASE_URL=https://anibox-xi.vercel.app npm run test:audit` (prod live)
