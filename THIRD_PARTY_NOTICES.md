# Notices des composants tiers

Fabrics réutilise du code et des contenus open source (décision D77). Ce fichier liste leurs
licences. **À revoir avant toute diffusion commerciale** : les lignes marquées « à vérifier » ne
sont pas encore confirmées.

## Pascal Editor (origine des modules `packages/`, `apps/editor`, `plugins/`)

Relevé du 2026-11-17 (M17), à partir du clone de Pascal Editor au commit `7f30521`. Depuis M24 bis
(ADR 0008, D84), ce code est devenu du code Fabrics : il a été déménagé dans `packages/`, `apps/editor`
et `plugins/`, et ses paquets renommés `@fabrics/*`. Aucune mise à jour de Pascal n'est reprise.
L'historique des modifications faites avant ce déménagement est dans
`docs/history/pascal-changes.md`.

Texte de la licence d'origine (aussi présent dans le `LICENSE` de chaque paquet : cli, core, editor,
geometry-script, ifc-converter, mcp, nodes, viewer) :

```text
MIT License

Copyright (c) 2026 Pascal Group Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Contenus inclus

| Contenu | Emplacement | Licence | État |
|---|---|---|---|
| Polices du PDF : Liberation Sans (GeistMono retirée avec l’export pdfkit, M24 bis U1) | `packages/editor/src/lib/floorplan/pdf-fonts/` | SIL OFL 1.1 (fichiers `LICENSE-*.txt` présents) | Confirmé |
| Polices de l'application : Plus Jakarta Sans, Geist (`public/fonts`, `app/fonts`) | `apps/editor/` | OFL 1.1 en amont | **À vérifier** (aucun fichier de licence dans le dépôt) |
| 145 objets 3D (GLB) et vignettes | `apps/editor/public/items/` | Non indiquée | **À vérifier** avant toute diffusion |
| ~300 textures de matériaux (KTX2, WebP, JPG) | `apps/editor/public/material/` | Non indiquée | **À vérifier** |
| Ciel HDRI `venice_sunset_1k.hdr` | `apps/editor/public/hdri/` | Probablement CC0 (Poly Haven) | **À vérifier** |
| Sons (38 MP3) | `apps/editor/public/audios/sfx/` | Non indiquée | **À vérifier** |
| Icônes (WebP, SVG) | `apps/editor/public/icons/` | Non indiquée (certaines générées par IA selon `icons/fittings/README.md`) | **À vérifier** |
| Fichiers IFC d'exemple | `fixtures/ifc-samples/` (à déposer à la main) | Variable ; `01-duplex.ifc` (NIBS) a des conditions **contradictoires** (CC BY 4.0 / CC BY-ND 3.0) | **Tests locaux seulement**, exclus de Git (`.gitignore`), jamais redistribués |

### Extensions (`plugins/`)

Copiées depuis leurs dépôts GitHub (commits épinglés par Pascal) en M24 bis (U2), renommées
`@fabrics/plugin-*`. Vérifié le 2026-11-18 (M19 A5) dans leur `package.json` : **toutes sous licence
MIT** (fichier `LICENSE` conservé dans chaque dossier).

| Extension | Origine | Services externes appelés (seulement quand on l'utilise) |
|---|---|---|
| `plugin-trees` (arbres) | `pascalorg/plugin-trees` | — |
| `plugin-environment` (sol, eau, ciel) | `AxiomeCG/environment` | Décodeur Draco de Google (`gstatic.com`) pour certains modèles |
| `plugin-bones` (ossature) | `pascalorg/plugin-bones` | Un modèle 3D sur le stockage Supabase de Pascal |
| `plugin-pool` (piscine) | `sudhir9297/pool-pascal-plugin` | Icônes `api.iconify.design` |
| `plugin-landscape` (paysage) | `pascalorg/plugin-landscape` | — (modèles inclus) |
| `plugin-bath-space` (salle de bain) | `pascalorg/plugin-bath-space` | Liens vers des fiches de fabricants (simples liens) |
| `plugin-streetscape` (rues) | `pascalorg/plugin-streetscape` | Fonds de carte CARTO (`basemaps.cartocdn.com`) |
| `plugin-webxr` (réalité virtuelle) | `sudhir9297/webxr-pascal-plugin` ; dépend de `@react-three/xr` (MIT), `iwer` et `@iwer/devui` (MIT, émulateur de casque) | — |
| `@mint/pascal-plugin` (génération d'objets 3D) | **Non repris** : essayé puis retiré à la demande de l'utilisateur (2026-11-18) | `api.mint.gg` |

Le moteur charge aussi les objets de son catalogue depuis le CDN de Pascal (`editor.pascal.app`,
adresse par défaut de `configureViewer`) et les décodeurs Draco / Basis depuis `gstatic.com` et
`cdn.jsdelivr.net`.

## Outils hors application

| Outil | Licence | Usage |
|---|---|---|
| IfcOpenShell 0.9.0.post1 (Python) | **LGPL-3.0** | Contrôle des fichiers IFC (`tools/ifc/`), dans un environnement Python séparé. Ni inclus ni distribué avec l'application. Un service hébergé exigerait une ADR. |
| Bun 1.4.4 | MIT | Tests des modules `packages/` (développement seulement, jusqu'au lot U3 de M24 bis) |
| PGlite 0.5.15 (`@electric-sql/pglite`) | Apache-2.0 (code) ; PostgreSQL License (Postgres compilé en WASM) | Contrôle des scripts SQL de Supabase (`npm run check:sql`), développement seulement : ni inclus ni distribué avec l'application |

## Dépendances npm

Les dépendances (`package.json` de la racine, de `packages/*`, `apps/editor` et `plugins/*`) gardent
leurs propres licences, consultables dans `node_modules/<paquet>/LICENSE`. `@pascal-app/lingo`
(analyse des quantités saisies, MIT) reste une dépendance npm externe. Points à examiner avant une
diffusion commerciale : `web-ifc` (WASM, MPL-2.0), `manifold-3d` (WASM, Apache-2.0), `gsap` (licence
GreenSock « no charge »).
