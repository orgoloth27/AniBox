# AniBox — Design System (`DESIGN.md`)

## Direction Artistique
- **Concept** : Journal cinématographique sombre pour animés & mangas (esthétique inspirée de Letterboxd, sobre et lisible).
- **Cadrans** :
  - `DESIGN_VARIANCE`: `medium` (application produit expressive mais disciplinée)
  - `VISUAL_DENSITY`: `balanced`
  - `MOTION_INTENSITY`: `subtle` (uniquement du motion fonctionnel spring sur les changements d'état, zéro décoration gratuite)

## Palette
- **Fond principal** : `#14181c` (charbon profond)
- **Surfaces / cartes** : `#1c2228`, bordures `slate-800`
- **Texte principal** : `#e5edf4` / `#ffffff`
- **Texte secondaire** : `slate-300` / `slate-400` (contraste ≥ 4.5:1 WCAG AA sur `#1c2228`, jamais `slate-500` sur fond sombre)
- **Accents sémantiques** :
  - Vert primaire / Terminé : `#00e054`
  - Orange / En cours : `#ff8000`
  - Bleu / Watchlist : `#40bcf4`

## Typographie
- **Titres & marque (`--font-display`)** : `Bricolage Grotesque` (personnalité éditoriale forte, hors polices IA génériques)
- **Corps & UI (`--font-sans`)** : `DM Sans`
- **Compteurs & métadonnées (`--font-mono`)** : `JetBrains Mono`
- **Plancher typographique** : aucun texte fonctionnel en dessous de `11px` (`text-[11px]`).
- **Hiérarchie** : `h1` ≥ `24px`, `h2` ≥ `15px`, corps `13px–14px`, méta `11px–12px`. `text-wrap: balance` sur les titres.

## Motion (Fluid Functionalism)
- Pilules d'onglets glissantes (`layoutId` + spring `{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }`) sur la navigation principale et le filtre Animés/Mangas.
- Respect strict de `prefers-reduced-motion` (`<MotionConfig reducedMotion="user">`).
- Aucune animation gratuite sur les cartes de catalogue ou les formulaires.
