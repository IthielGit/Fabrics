# 02 — Architecture

À partir de M17, Fabrics intègre Pascal Editor : voir « Intégration de Pascal Editor » plus bas.

Tout est open source et utilisable gratuitement. Pas de serveur à écrire pour le MVP :
le navigateur fait le rendu, les calculs et les exports ; Supabase stocke les comptes et les
projets à partir du jalon M13.

## Stack et dépendances autorisées

Installe toujours la **dernière version stable** au moment de l'installation, sauf indication.

| Rôle | Paquet(s) | Jalon | Remarque |
|---|---|---|---|
| Base | `vite`, `react`, `react-dom`, `typescript` | M0 | via `npm create vite@latest` (modèle `react-ts`) |
| Styles | `tailwindcss`, `@tailwindcss/vite` | M0 | Tailwind v4, plugin Vite, pas de `tailwind.config.js` obligatoire |
| Routage | `react-router` | M0 | 2 routes seulement |
| Canevas | `konva`, `react-konva` | M1 | la version **majeure** de `react-konva` doit correspondre à celle de `react` |
| État | `zustand` | M1 | un store éditeur, un store projets |
| Stockage local | `idb-keyval` | M1 | IndexedDB (projets + images) |
| Icônes | `lucide-react` | M1 | seule source d'icônes |
| Utilitaire | `clsx` | M1 | classes conditionnelles |
| Tests | `vitest` | M1 | fonctions pures (géométrie, métrés, unités) |
| PDF | `jspdf` | M4 | PNG/JPG viennent de Konva, sans bibliothèque |
| Excel (métrés) | `fflate` | hors jalon K | accord de l'utilisateur le 2026-11-11 ; sert seulement à zipper le `.xlsx`, dont le XML est écrit à la main (`src/features/export/metresXlsx.ts`), chargé à la demande |
| Animation (page d'introduction) | `gsap` | hors jalon | demandé par l'utilisateur le 2026-11-13 ; licence GreenSock « no charge » ; ScrollTrigger inclus ; sert seulement à la page `/bienvenue` (`src/components/intro/`) |
| Défilement fluide (page d'introduction) | `lenis` | hors jalon | demandé par l'utilisateur le 2026-11-13 ; licence MIT ; actif seulement sur `/bienvenue`, arrêté en quittant la page |
| Backend | `@supabase/supabase-js` | M13 | Auth + Postgres + Storage |
| 3D | `three`, `@react-three/fiber`, `@react-three/drei` | M8 | **à confirmer par l'utilisateur au début de M8** ; version majeure de `@react-three/fiber` compatible avec `react` |
| DXF (import) | `dxf-parser` | M11 | accord de l'utilisateur le 2026-11-12 (D61) ; l'export DXF est écrit à la main (format texte R12), sans bibliothèque |
| Temps réel | `yjs`, `y-websocket` | M14 | Cloudflare Workers + Durable Objects (D68) ; `y-websocket` côté navigateur (lot D) |
| Temps réel (serveur) | `yjs`, `y-protocols`, `lib0` ; dev : `wrangler`, `typescript`, `vitest` | M14 lot C | accord de l'utilisateur le 2026-11-13 ; **uniquement dans `collab-server/`** (son propre `package.json`), jamais dans l'application |

| Modules venus de Pascal Editor (`@fabrics/*`, ex-`@pascal-app/*`) | `core`, `viewer`, `editor`, `nodes`, `ifc-converter`, `geometry-script`, `mcp` et **toutes leurs dépendances** (zod, zundo, mitt, nanoid, polygon-clipping, three-bvh-csg, three-mesh-bvh, manifold-3d, web-ifc, pdfkit, Lingui, Radix, cmdk, dnd-kit, motion, howler, SDK MCP, hono…) | M17 | accord D78 du 2026-11-17 ; workspaces npm `packages/*`, `plugins/*` (M24 bis U2 ; `apps/editor` retiré en U9, `cli` en U10) ; doublons avec Fabrics tranchés en M17 (voir « Intégration de Pascal Editor ») |
| Outils des modules | Vitest et oxlint, comme `src/` (bun et Biome retirés au lot U3 de M24 bis, D86), Playwright | M17 | outils de développement uniquement |
| IfcOpenShell | Python 3.11+ (`ifcopenshell`) | M17, M22 | validation IFC hors application (script local et CI), LGPL ; service hébergé seulement par ADR |
| Contrôle SQL | dev : `@electric-sql/pglite` (version exacte 0.5.15) | M23 | accord de l'utilisateur le 2026-11-27 ; Postgres dans Node pour exécuter `supabase/*.sql` et vérifier les règles d'accès (`npm run check:sql`, dans `check:all`) ; outil de développement, jamais dans l'application |

Interdits sans accord : `html2canvas` (inutile, Konva exporte lui-même), `fabric`, bibliothèques
d'UI complètes (MUI, Ant…), `uuid` (on utilise `crypto.randomUUID()`), `moment`,
bibliothèques de glisser-déposer (`dnd-kit`…) : le réordonnancement des calques utilise le
glisser-déposer HTML5 natif, complété par des boutons « Monter / Descendre ».

Tests : `idb-keyval` est simulé avec `vi.mock` (pas de `fake-indexeddb`).

## Structure des dossiers

Arborescence depuis M24 bis (2026-12-09) : une seule application et ses modules, installés par `npm install`
(workspaces npm), compilés par Vite qui lit directement leurs sources TypeScript.

```
fabrics/
├── CLAUDE.md
├── docs/                      # ces documents (historique compris)
├── supabase/                  # schéma et scripts SQL
├── .env.example               # versionné ; .env.local NON versionné (clés Supabase)
├── index.html, vite.config.ts, vitest*.config.ts
├── public/                    # fichiers servis : objets 3D (items/), matières, icônes, sons, ciel, polices
├── baseline/                  # références anti-régression (métrés, DQE, IFC, tests des modules, gardes)
├── scripts/                   # check:all, gardes (check-unified.mjs), tests des modules, correctifs
├── patches/                   # correctifs appliqués après npm install (three, three-bvh-csg, iwer)
├── tooling/                   # configurations TypeScript et Vitest communes
├── packages/                  # modules @fabrics/*
│   ├── core/                  # scène (nœuds, store, systèmes), géométrie, unités (units/format.ts), défauts
│   ├── nodes/                 # un dossier par type d'objet (mur, porte, pièce, toiture…)
│   ├── viewer/                # rendu 3D, primitives d'interface légères (@fabrics/viewer/primitives)
│   ├── editor/                # éditeur du plan (2D et 3D), panneaux, outils, exports 3D
│   ├── ifc-converter/         # import et export IFC
│   ├── geometry-script/       # scripts de géométrie (finitions, objets scriptés)
│   └── mcp/                   # serveur MCP (outils de l'assistant)
├── plugins/                   # extensions @fabrics/plugin-* (paysage, piscine, rue, environnement…)
└── src/                       # l'application
    ├── main.tsx, App.tsx      # entrée et routes
    ├── theme.css, index.css   # thème unique et Tailwind
    ├── locales/fr.po          # catalogue unique des textes (Lingui), compilé dans fr.ts
    ├── i18n/                  # t('id'), useT()
    ├── types/document.ts      # modèle des Visuels et vue des plans
    ├── features/              # logique pure testée : métrés, cotes, DQE, exports, IFC, persistance, scène…
    ├── stores/                # editorStore (historique, sélection), projets
    ├── editor-host/           # montage de l'éditeur du plan dans l'application (onglets, synchronisation)
    ├── pages/                 # accueil, éditeur Visuel, éditeur du plan (PlanEditorPage), partage…
    └── components/            # écrans (accueil, éditeur Visuel, vues, panneaux), editor-shell/, ui/
```

## Modèle de données

Un projet = un document JSON complet. On ne découpe **pas** les éléments en lignes de base de
données : le document est enregistré d'un seul bloc (simple, rapide, compatible Yjs plus tard).

```ts
// src/types/document.ts

export type ProjectKind = 'design' | 'plan';

export interface Project {
  id: string;
  name: string;
  kind: ProjectKind;
  document: FabricsDocument; // projet Plan (M18, ADR 0004) : vue calculée de `scene`, jamais enregistrée
  // M18 (ADR 0001) : scène Pascal d'un projet Plan, seule source de vérité, seule enregistrée.
  scene?: PlanScene;
  thumbnail?: string;        // data URL (local) ou chemin Storage (cloud)
  createdAt: string;         // ISO 8601
  updatedAt: string;
}

export interface FabricsDocument {
  version: 4;                // incrémenté si le format change (migration : features/documents/migrations.ts)
  unit: 'px' | 'mm';         // 'px' pour design, 'mm' pour plan
  page: Page;
  elements: CanvasElement[]; // ordre du tableau = ordre d'affichage (dernier = au-dessus)
  plan?: PlanSettings;       // présent seulement si kind = 'plan'
  levels?: Level[];          // M6 : plans uniquement, au moins un niveau, triés par altitude croissante
}

export interface Page {
  width: number;             // dans l'unité du document
  height: number;
  background: string;        // couleur hex
}

// Niveau (étage) d'un plan (M6).
export interface Level {
  id: string;
  name: string;              // « Rez-de-chaussée », « Étage 1 »…
  elevation: number;         // mm, altitude du plancher
  height: number;            // mm, hauteur d'étage (défaut 2 700) ; les nouveaux murs la prennent
  slabThickness: number;     // mm, épaisseur de dalle (défaut 200)
}

export interface PlanSettings {
  scale: number;             // dénominateur d'échelle d'impression par défaut : 50 → 1:50
  gridSize: number;          // mm, défaut 100 (10 cm)
  snapToGrid: boolean;
  defaultWallThickness: number; // mm, défaut 200
  defaultWallHeight: number;    // mm — plus utilisé depuis M6 (la hauteur d'un nouveau mur vient du niveau actif) ; conservé pour les anciens projets
}

interface BaseElement {
  id: string;
  name: string;              // affiché dans les calques
  x: number;                 // position dans l'unité du document
  y: number;
  rotation: number;          // degrés
  opacity: number;           // 0 → 1
  locked: boolean;
  hidden: boolean;
  levelId?: string;          // M6 : niveau de l'élément (plans) ; absent = commun à tous les niveaux
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  width: number;
  fontFamily: string;
  fontSize: number;
  fontStyle: 'normal' | 'bold' | 'italic' | 'bold italic';
  align: 'left' | 'center' | 'right';
  fill: string;
  // Texte d'un fond importé (M11 bis, DXF) : même groupe que les traits du fond.
  groupId?: string;
}

export interface RectElement extends BaseElement {
  type: 'rect';
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
}

export interface EllipseElement extends BaseElement {
  type: 'ellipse';
  radiusX: number;
  radiusY: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export interface LineElement extends BaseElement {
  type: 'line';
  points: number[];          // [x1, y1, x2, y2, …] relatifs à (x, y)
  stroke: string;
  strokeWidth: number;
  arrowEnd: boolean;
  // Fond importé (M11, DXF) : toutes les lignes d'un même fichier partagent ce groupe ; une seule
  // ligne dans les calques, trait fin constant à l'écran. Absent : ligne ordinaire.
  groupId?: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  assetId: string;           // clé de l'image dans le stockage (IndexedDB ou Supabase Storage)
  width: number;
  height: number;
}

// --- Éléments réservés au mode plan (unité : mm) ---

export interface WallElement extends BaseElement {
  type: 'wall';
  points: number[];          // axe du mur, polyligne ouverte [x1, y1, x2, y2, …], absolus
  thickness: number;         // mm
  height: number;            // mm, sert à la surface murale
  fill: string;
}

export interface RoomElement extends BaseElement {
  type: 'room';
  points: number[];          // polygone fermé (le dernier point rejoint le premier), absolus
  fill: string;              // couleur semi-transparente
  showLabel: boolean;        // affiche nom + surface au centre
  // Faux plafond (M11 bis lot G) : la pièce a un faux plafond, listé dans les métrés. Absent = non.
  falseCeiling?: boolean;
}

export interface DimensionElement extends BaseElement {
  type: 'dimension';
  points: [number, number, number, number]; // deux extrémités, absolues
  offset: number;            // décalage de la ligne de cote, mm
  // Version où la cote est visible (M10 ter lot B) ; absent : les deux (pas de migration).
  visibleIn?: 'client' | 'execution';
}

// Style d'une ouverture (M10 bis) : choisit le dessin (plan, façade, 3D) ; styles permis selon `kind`
// (`src/features/openings/styles.ts`). Sans style : battant / deux vantaux / coulissante.
export type OpeningStyle =
  | 'swing' | 'double' | 'slidingSurface' | 'slidingPocket' | 'folding' | 'swingBoth'
  | 'garageSectional' | 'garageTilt'                       // portes
  | 'casement2' | 'casement1' | 'fixed' | 'sliding' | 'tilt' // fenêtres
  | 'bay-sliding' | 'bay-fixed' | 'free';                  // baies

// Ouverture (M5) : position relative à son mur, pas de points absolus.
export interface OpeningElement extends BaseElement {
  type: 'opening';
  kind: 'door' | 'window' | 'bay';   // porte, fenêtre, baie
  style?: OpeningStyle;      // facultatif (M10 bis) : absent = style par défaut du `kind`
  tiltTurn?: boolean;        // facultatif : oscillo-battant (fenêtres à vantaux), marque en façade seulement
  wallId: string;            // mur porteur ; supprimé avec lui
  segmentIndex: number;      // segment de la polyligne du mur
  offset: number;            // mm, du début du segment au centre de l'ouverture
  width: number;             // mm
  height: number;            // mm
  sillHeight: number;        // mm, 0 pour une porte
  hinge: 'start' | 'end';    // côté des gonds
  side: 'left' | 'right';    // côté du mur vers lequel la porte s'ouvre
}

export type CanvasElement =
  | TextElement | RectElement | EllipseElement | LineElement | ImageElement
  | WallElement | RoomElement | DimensionElement | OpeningElement;
```

Valeurs par défaut à la création d'un plan : page 20 000 × 15 000 mm, `scale: 50`,
`gridSize: 100`, `snapToGrid: true`, `defaultWallThickness: 200`, `defaultWallHeight: 2500`.
La page d'un plan est une **zone de travail**, pas une feuille : elle n'a pas à tenir sur
du papier (voir « Export »).

### Formats de départ d'un Visuel (px)

| Format | Largeur × hauteur |
|---|---|
| Post carré | 1080 × 1080 |
| A4 | 2480 × 3508 (A4 à 300 dpi) |
| Affiche A3 | 3508 × 4961 (A3 à 300 dpi) |
| Bannière | 1500 × 500 |

### Géométrie des éléments de plan (`wall`, `room`, `dimension`)

- Leurs `points` sont en **coordonnées absolues** du document ; `x = 0`, `y = 0` et
  `rotation = 0` en permanence.
- Le `Transformer` ne permet que le **déplacement** de ces éléments (ni rotation, ni
  redimensionnement). À la fin du glisser, on ajoute le décalage à tous les points puis on
  remet la position du nœud Konva à (0, 0).
- La forme se modifie uniquement par l'**édition des sommets** (jalon M3).
- `DimensionElement.points` reste un tuple de 4 nombres (deux extrémités exactement).

## Unités et échelle (mode plan)

- Toute géométrie de plan est stockée en **millimètres**, en nombres.
- Le rendu convertit avec une constante `PX_PER_MM_AT_ZOOM_1 = 0.2` (1 m = 200 px à zoom 100 %).
  Le zoom de l'écran est indépendant de l'échelle d'impression.
- L'échelle d'impression (`plan.scale`) ne sert qu'à l'export PDF.
- La barre d'état en bas de l'éditeur affiche les deux valeurs séparément, par exemple
  `Zoom 100 % · Impression 1:50`. On n'affiche jamais une échelle « écran » : elle dépend de
  la taille et de la résolution du moniteur et serait fausse.
- Affichage (choix de l'utilisateur du 2026-12-05 ; avant : mm entiers « Métrique architectural ») :
  longueurs en **centimètres**, arrondies au mm, avec une décimale seulement au besoin (`280 cm`,
  `280,5 cm`, jamais `2800 mm` ni `2,80 m`) ; surfaces en `m²` avec 2 décimales (`12,40 m²`) ;
  volumes en `m³` ; séparateur décimal virgule. Cela vaut pour l'interface, les champs de saisie,
  les cotes, les exports (PDF, CSV, XLSX, textes DXF, IFC) et la grille. **Une seule source**
  (M24 bis, U4) : `packages/core/src/units/format.ts`, importé par `@fabrics/core/units`
  (`formatLength`, `formatLengthPair`, `formatCmValue`, `formatArea`, `formatSceneLength`,
  `formatSceneArea`, `parseLength`, `parseLengthInput`, `parseSceneLengthInput`) ;
  `src/features/units/format.ts` le réexporte. La garde 1 de `npm run check:unified` refuse toute
  mise en forme d'unité écrite à la main (0 écart, bloquante). Exception jusqu'à M25 : les messages
  écrits pour l'assistant IA (outils, refus, constats) restent en mètres, liste commentée dans
  `scripts/check-unified.mjs`.
- Saisie : un nombre sans unité est en cm. `mm` et `m` restent acceptés si l'utilisateur les écrit.
- Stockage inchangé : mm dans les documents Fabrics, mètres dans la scène Pascal. La géométrie DXF
  exportée reste en mm (unité déclarée du fichier) ; seuls ses textes de cotes sont en cm.
- **Exception DQE (D23-17, 2026-11-26)** : dans le DQE (panneau, XLSX, PDF), la quantité d'un poste
  s'écrit dans l'unité de son prix (`ml`, `m²`, `m³`, `U`, `FFT`…), avec 2 décimales pour `ml`, `m²`
  et `m³`. Les métrés dont elle est tirée restent affichés en cm.

### Calibrage d'une image de plan
1. L'utilisateur importe une image (élément `image`).
2. Outil Calibrer : il clique deux points A et B sur l'image, puis saisit la distance réelle D (m).
3. Facteur = `D_mm / distance(A, B)` en unités du document ; on multiplie `width` et `height`
   de l'image par ce facteur (et on ajuste `x`, `y` pour garder A fixe).

## Calculs de métrés

Fonctions pures dans `src/features/measurements/` et `src/features/geometry/`, testées.

| Métré | Formule |
|---|---|
| Surface d'une pièce | formule du lacet (shoelace) : `|Σ (xᵢ·yᵢ₊₁ − xᵢ₊₁·yᵢ)| / 2`, mm² → m² (÷ 1 000 000) |
| Périmètre d'une pièce | somme des longueurs des côtés, polygone fermé |
| Longueur d'un mur | somme des segments de l'axe |
| Surface murale brute | longueur du mur × `height` (une face, sans déduction d'ouvertures) |
| Surface murale nette | surface brute − surfaces des ouvertures du mur (jamais négative) |
| Surface d'une ouverture | `width` × hauteur limitée à ce qui reste au-dessus de l'allège |
| Longueur d'une cote | distance entre les deux extrémités |

**Surface au tracé.** La surface et le périmètre d'une pièce sont ceux du **polygone tel
qu'il est dessiné**. Si l'utilisateur aimante ses points sur l'axe des murs, la surface inclut
la moitié de l'épaisseur des murs ; pour une surface intérieure, il trace la pièce le long
des faces intérieures. Le panneau Métrés l'indique en une ligne sous le tableau des pièces
(« Surfaces mesurées sur le contour tracé »). L'aimantation propose donc aussi les **angles
des faces des murs**, en plus des sommets de l'axe. Le calcul automatique de la surface
intérieure est une idée pour après le MVP.

Le panneau **Métrés** affiche :
- un tableau des pièces : nom, surface, périmètre ;
- un tableau des murs : nom, longueur, surface murale brute, surface murale nette ;
- un tableau des ouvertures (si le plan en a) : nom, dimensions, surface, avec le nombre de
  portes, de fenêtres et de baies ;
- les totaux : surface totale des pièces, linéaire total de murs, surface murale brute et
  nette, surface totale des ouvertures.

Export **CSV** (séparateur `;`, décimales à virgule, encodage UTF-8 avec BOM pour Excel) avec
les mêmes tableaux ; les murs y ont en plus l'épaisseur, la hauteur et la surface des
ouvertures, et le tableau des ouvertures donne type, mur, largeur, hauteur, allège et surface.

Tests minimum : carré 4 m × 3 m → 12,00 m² et 14,00 m ; polygone en L connu ; polygone
parcouru dans les deux sens → même surface ; mur en 3 segments → somme exacte.

## Aimantation (snapping)

Ordre de priorité quand l'utilisateur place un point :
1. extrémité ou sommet existant (mur, pièce, cote), angle d'une face de mur, ou croisement de
   deux axes de construction, à moins de 8 px écran ;
2. ligne d'un axe de construction (projection perpendiculaire) à moins de 8 px écran ; sans
   effet avec Maj (la direction contrainte prime) ;
3. grille si `snapToGrid` ;
4. avec **Maj** enfoncée : contrainte à 0°, 45° ou 90° depuis le point précédent.

Les **axes** sont communs à tous les niveaux (pas de `levelId`) : on s'y aimante sur n'importe
quel niveau. Étiquettes automatiques : un axe qui va plutôt de gauche à droite reçoit une
lettre (A, B… Z, AA…), un axe plutôt vertical reçoit un nombre (1, 2…), à la suite de la plus
grande étiquette existante de son sens ; le repère se modifie dans Propriétés.

Les guides d'alignement (bords et centres des éléments voisins) s'appliquent au déplacement
d'éléments dans les deux modes.

## État de l'application

`editorStore` (Zustand) contient : `project`, `selectedIds: string[]`, `activeTool`,
`zoom`, `stagePosition`, `history: { past: FabricsDocument[]; future: FabricsDocument[] }`,
`saveStatus: 'saved' | 'saving' | 'error'`.

- Toute modification du document passe par une action du store qui empile l'ancien document
  dans `history.past` (100 états maximum) et vide `history.future`.
- Pendant un glisser-déposer, on n'empile **qu'une fois**, à la fin du geste.
- Les mises à jour sont immuables (copie des objets modifiés).

## Persistance

Interface commune, deux implémentations :

```ts
// src/features/persistence/types.ts
export interface ProjectRepository {
  list(): Promise<Omit<Project, 'document'>[]>;
  get(id: string): Promise<Project | null>;
  save(project: Project): Promise<void>;
  remove(id: string): Promise<void>;
  putAsset(id: string, blob: Blob): Promise<void>;
  getAssetUrl(id: string): Promise<string>;   // object URL (local) ou URL signée (cloud)
}
```

- `LocalRepository` (M1) : IndexedDB via `idb-keyval`. Projets et images.
- `SupabaseRepository` (M13) : table `projects` + bucket Storage `assets`, voir
  `supabase/schema.sql`. Chemin des images : `<user_id>/<assetId>`.
- Sauvegarde automatique : 1 seconde après la dernière modification (debounce), indicateur
  « Enregistrement… / Enregistré ✓ / Erreur » dans l'en-tête. Sauvegarde aussi à la fermeture
  de l'onglet (`visibilitychange`).
- Au jalon M13 : un utilisateur connecté utilise `SupabaseRepository` ; à la première connexion,
  on propose d'importer les projets locaux dans le cloud.

### Images partagées entre projets

Dupliquer un projet ou coller une image dans un autre projet **réutilise le même `assetId`**
(pas de copie du fichier). Conséquence :
- `remove(projectId)` supprime le projet, puis supprime **uniquement** les images que plus
  aucun projet restant ne référence (parcours des `elements` de type `image`).
- Cette règle vaut pour `LocalRepository` (M1) et `SupabaseRepository` (M13, par utilisateur).
- Supprimer une image du canevas ne supprime pas le fichier (l'annulation doit pouvoir la
  restaurer) ; le nettoyage se fait à la suppression du projet.

## Export (100 % navigateur)

| Format | Méthode |
|---|---|
| PNG | `stage.toDataURL({ mimeType: 'image/png', pixelRatio })` sur la zone de la page |
| JPG | idem avec `image/jpeg`, qualité 0,92, fond de page forcé (pas de transparence) |
| PDF | `jspdf` en unité `mm`, format A4 ou A3, portrait/paysage ; image PNG de la page insérée |
| CSV | métrés, voir ci-dessus |

Avant tout export : masquer le transformateur de sélection, les guides et la grille, puis les
réafficher.

**Zone exportée**
- Visuel : la page entière.
- Plan : l'**emprise du contenu**, c'est-à-dire le rectangle englobant les éléments visibles
  (non masqués), agrandi de 500 mm réels de chaque côté. Un plan vide ne s'exporte pas
  (bouton désactivé avec un message).

**PDF d'un Visuel** : l'image de la page est centrée sur la feuille avec des marges de
10 mm, en gardant ses proportions. Exception : un Visuel au format A4 (ou A3) exporté sur la
même feuille occupe toute la page, sans marge. L'orientation proposée par défaut est celle
qui correspond aux proportions du Visuel.

**PDF à l'échelle (plans)** : taille sur papier (mm) = taille réelle (mm) ÷ `scale`. Zone
imprimable = feuille − marges de 10 mm − bande de 20 mm en bas réservée au cartouche et à
la barre d'échelle. Si la zone exportée dépasse la zone imprimable, afficher un
avertissement avec l'échelle la plus proche qui tient (1:100, 1:200) et l'option « Ajuster à
la page » (l'échelle n'est alors plus garantie et le cartouche l'indique). Cartouche en bas à
droite : nom du projet, date, échelle (`1:50` ou `Sans échelle`). Barre d'échelle graphique
de 1 m. L'échelle par défaut reste 1:50 ; la page de travail par défaut (20 × 15 m) ne tient
pas sur une feuille, ce qui est normal puisque seule l'emprise du contenu est exportée.

**Résolutions**
- PNG/JPG : ×1, ×2, ×3. Pour un plan, ×1 correspond à `PX_PER_MM_AT_ZOOM_1` (0,2 px/mm).
- PDF : rendu à 200 dpi.
- **Plafond** : une image exportée ne dépasse jamais **8 192 px** sur son plus grand côté ni
  **16 777 216 pixels** au total (limites sûres du canvas sur Chrome, Firefox et Safari).
  Les résolutions qui dépasseraient sont grisées avec la taille obtenue affichée ; pour le
  PDF, le dpi est réduit automatiquement jusqu'à respecter le plafond.

## Raccourcis clavier

**Décision D82 (2026-11-27)** : une lettre pour les débutants (anciennes touches de Fabrics) **et** les codes
Revit à deux lettres pour les habitués, dans l'éditeur Plan (Pascal). Code : `packages/editor/src/lib/fabrics-shortcuts.ts`.

| Lettre | Code Revit | Action |
|---|---|---|
| `V` | — | Sélection |
| `W` | `WA` | Mur |
| `P` (ou `Z`) | `RM` | Pièce |
| `B` (ou `Maj + D`) | `DR` | Porte |
| `F` (ou `Maj + W`) | `WN` | Fenêtre |
| `D` | `DI` | Cote |
| `A` | `GR` | Axes de construction |
| `O` | `CM` | Objets (catalogue) |
| `Maj + S` | `ST` | Escalier |
| `Maj + R` | `RF` | Toiture |
| — | `SB` | Dalle |
| — | `PT` | Peinture |
| `M` | — | Mesurer |
| `G` | — | Terrain |
| `X` | — | Mode suppression |
| — | `CO` | Copier la sélection et poser la copie |
| `R` | `RO` | Pivoter la sélection |
| `Suppr` | `DE` | Supprimer la sélection |
| — | `ZF` | Cadrer la vue sur le dessin |
| Flèches | — | Déplacer la vue (rien de sélectionné) ; décaler le mur sélectionné |
| `Ctrl + Z` / `Ctrl + Maj + Z` | — | Annuler / Rétablir |
| `Ctrl + C` / `X` / `V` | — | Copier / Couper / Coller |

Une lettre qui commence un code (`W`, `D`, `P`, `G`, `Z`) attend 400 ms la seconde lettre ; `R`, `C`, `S`
agissent tout de suite et laissent 800 ms pour la seconde. Les raccourcis sont ignorés quand le focus est
dans un champ de saisie. La liste complète est dans **Paramètres → Raccourcis clavier**.

L'éditeur Visuel garde ses touches : `V` Sélection, `T` / `R` / `O` / `L` Texte / Rectangle / Ellipse / Ligne,
`Suppr`, `Ctrl + Z`, `Ctrl + D`, `Ctrl + 0`.

## Mode bâtiment (jalons M5 à M11)

Cette section **prévoit** les règles ; le modèle de données ci-dessus reste la source de vérité
tant que le jalon correspondant n'a pas commencé. Chaque jalon qui change le format du document
incrémente `FabricsDocument.version` et ajoute une **migration** pure et testée
(`src/features/documents/migrations.ts`), appliquée à l'ouverture d'un projet.

### Ajouts prévus au modèle de données

```ts
// M5 — version 2 : OpeningElement, intégré au modèle ci-dessus.

// M6 — version 3 (réalisé, voir le modèle de données ci-dessus)
export interface Level {
  id: string;
  name: string;              // « Rez-de-chaussée », « Étage 1 »…
  elevation: number;         // mm, altitude du plancher
  height: number;            // mm, hauteur d'étage (défaut 2 700)
  slabThickness: number;     // mm, épaisseur de dalle (défaut 200)
}
// FabricsDocument.levels?: Level[]   (projets Plan uniquement, au moins un niveau)
// BaseElement.levelId?: string       (éléments de plan ; absent = commun à tous les niveaux)
// PlanSettings.showAnnotations?: boolean (M11 bis : flèche du nord et repère de niveau ; absent = non)
// PlanSettings.northAngle: number    (M8, réalisé, version 4 : degrés 0–359, sens horaire depuis le haut du plan ; 0 = nord en haut)

// M7
export interface AxisElement extends BaseElement {
  type: 'axis';
  points: [number, number, number, number];
  label: string;             // « A », « 1 »… ; commun à tous les niveaux (pas de levelId)
}
export interface FurnitureElement extends BaseElement {
  type: 'furniture';
  symbol: string;            // identifiant dans la bibliothèque intégrée (ex. 'bed-double')
  width: number;             // mm
  depth: number;             // mm
}

// M9 (réalisé) : trois nouveaux types, **pas de changement de version** (même règle
// qu'en M7 : un nouveau type ne modifie aucun ancien projet).
export interface PlatformElement extends BaseElement {
  type: 'platform';
  points: number[];          // polygone fermé, absolus (règle D6 : déplacement seul)
  elevation: number;         // mm, hauteur du dessus par rapport au plancher du niveau
  thickness: number;         // mm, épaisseur sous le dessus ; défaut = elevation, jamais plus
  fill: string;
}
export interface StairElement extends BaseElement {
  type: 'stair';
  shape: 'straight' | 'l' | 'u';
  width: number;             // mm, emmarchement (largeur d'une volée)
  length: number;            // mm, longueur de la 1re volée (seule volée pour 'straight')
  length2?: number;          // mm, longueur de la 2e volée ('l', 'u')
  gap?: number;              // mm, jour central entre les deux volées ('u')
  mirrored?: boolean;        // tourne à gauche / à droite ('l', 'u')
  voidMargin: number;        // mm, marge de la trémie autour de l'emprise (défaut 50)
  // x, y, rotation : comme `furniture`. Paliers calculés (carré de côté `width`), jamais stockés.
  // levelId = niveau de départ ; niveau d'arrivée = niveau juste au-dessus (jamais stocké).
}
export interface ChimneyElement extends BaseElement {
  type: 'chimney';
  width: number;             // mm
  depth: number;             // mm
  heightAboveTop: number;    // mm, dépassement au-dessus du dernier niveau
  // x, y, rotation : comme `furniture`.
}

// M10
export interface SectionLineElement extends BaseElement {
  type: 'section';
  points: [number, number, number, number];
  label: string;             // « A » → coupe A–A
  lookLeft: boolean;         // sens de vue
}

// M10 bis (lot B) : nouveau type, pas de changement de version.
export type RoofShape = 'flat' | 'shed' | 'gable' | 'hip'; // plat, un pan, deux pans, croupe
export interface RoofElement extends BaseElement {
  type: 'roof';
  points: number[];          // contour au nu extérieur des murs (D40), absolus (règle D6)
  shape: RoofShape;
  pitch: number;             // degrés (D33) ; ignorée pour un toit plat
  overhang: number;          // mm, débord sur chaque côté (défaut 500, toit plat 0 : D41)
  ridgeEdge: number;         // côté parallèle au faîtage (deux pans) ou côté haut (un pan), 0 à 3
}
```

Règles :
- `roof` : versants, faîtage, égouts, arêtiers, pignons et quantités sont **calculés**
  (`src/features/building/roof.ts`, `computeRoof`), jamais stockés. Base = dessus des murs du
  niveau (D45). Toit en pente : rectangle obligatoire, pente de 1° à 75°. Croupe : faîtage
  toujours le long du grand côté. Pignons : prolongent le mur dessous (D43).
- `opening` : sa position est **relative au mur** ; elle n'a pas de points absolus. Le
  Transformer ne l'utilise pas : on la fait coulisser le long du segment, bornée par les
  extrémités du segment et les ouvertures voisines.
- `furniture`, `stair` et `chimney` : exceptions à la règle D6 parmi les éléments de plan :
  position, rotation et taille (`x`, `y`, `rotation` et leurs dimensions) comme une forme du
  Visuel. `platform` suit la règle D6 (points absolus, déplacement seul), comme une pièce.
- `furniture` a en plus
  `mirrored?: boolean` (objet retourné). Les symboles sont **créés pour Fabrics en « clean
  room »** et décrits par des données (primitives de dessin générées par des gabarits) dans
  `src/features/library/`, rendues par `FurnitureShape.tsx` (Konva) et `SymbolPreview.tsx`
  (SVG). Catalogue, format et tests : `docs/06-BIBLIOTHEQUE.md`.
- `axis` et `section` suivent la règle D6 (points absolus, déplacement seul).

### Niveaux (M6, réalisé)

- Les niveaux sont triés par altitude. Monter ou descendre un niveau recalcule les altitudes
  (chacun démarre où finit celui du dessous) ; modifier une altitude retrie la liste.
- Le niveau actif est un état d'interface (`editorStore.activeLevelId`), hors historique. On ne
  voit net, ne sélectionne et ne modifie que les éléments du niveau actif (`selectActiveElements`).
  Le niveau du dessous est affiché à 30 % d'opacité, sans interaction ni aimantation, et n'apparaît
  ni dans les exports ni dans les miniatures.
- Un élément créé ou collé reçoit le `levelId` du niveau actif. Dupliquer un niveau copie ses murs
  et leurs ouvertures (pas les pièces) juste au-dessus ; supprimer un niveau supprime ses éléments.
- Changer la hauteur d'étage d'un niveau remonte ou descend d'autant les niveaux au-dessus s'ils étaient empilés dessus (le niveau du dessus démarrait à altitude + hauteur) : les escaliers se recalculent. Un niveau dont l'altitude a été réglée à la main n'est pas déplacé.
- Les métrés d'un niveau ne comptent que ses propres éléments : les totaux du bâtiment sont la
  somme des niveaux. Le CSV a une colonne « Niveau » et un tableau de totaux par niveau.
- Les exports PNG, JPG et PDF d'un plan portent sur le niveau affiché.

### Outils de construction (M9)

- **Modes plutôt que nouveaux outils** : l'outil Mur a un mode « Mur droit » (2 clics) et
  l'outil Pièce un mode « Rectangle » (2 clics, coins opposés). Seuls Plateforme, Escalier et
  Cheminée ajoutent un bouton. Aucun nouveau raccourci clavier.
- **Pièce « avec murs »** : le rectangle tracé est la face **intérieure** ; on crée la pièce
  et **un seul mur fermé** dont l'axe est décalé vers l'extérieur d'une demi-épaisseur (pièce
  4000 × 3000 mm, mur de 200 mm → axe 4200 × 3200 mm). Un seul pas d'historique.
- **Pièces préfabriquées** : chaque modèle est une liste d'éléments (mur fermé, ouvertures,
  pièce, mobilier) en coordonnées relatives ; à la pose, nouveaux identifiants (les
  ouvertures pointent vers la copie du mur), translation au curseur, `levelId` du niveau actif.
  Elles ne fusionnent pas avec les murs voisins (deux murs accolés restent deux murs).
- **`Maj + R` étendu** : tourne toute la sélection de 90° autour du centre de son emprise
  commune. Murs, pièces, cotes et plateformes : rotation de leurs points ; ouvertures :
  inchangées (position relative à leur mur) ; mobilier, escaliers, cheminées : rotation et
  position. Les axes ne tournent pas (ils sont communs à tous les niveaux).
- **Plateforme** : dessus à `elevation` au-dessus du plancher du niveau ; volume de
  `thickness` sous le dessus. Métrés : surface (m²), volume = surface × épaisseur (m³).
- **Cheminée** : du plancher de son niveau jusqu'au dessus du dernier niveau +
  `heightAboveTop`. Affichée normalement sur son niveau, en contour fantôme sur les niveaux du
  dessus ; elle ne perce pas les dalles en 3D.

### Escaliers et trémies (M9)

- **Hauteur à monter** H = altitude du niveau du dessus − altitude du niveau de départ (dans
  le code, le niveau du dessus démarre à altitude + hauteur d'étage du niveau de départ).
- **Marches** : contremarches n = plus petit entier tel que H ÷ n ≤ 180 mm ; girons = n − 1 ;
  giron = longueur totale des volées ÷ (n − 1), au moins 250 mm. Longueur nécessaire =
  (n − 1) × 250 mm, répartie sur les volées (les paliers ne comptent pas). Exemple : H =
  2 700 mm → 15 contremarches de 180 mm, 14 girons, 3500 mm de volée au minimum. Escalier trop
  court : affiché en rouge avec la longueur nécessaire.
- **Paliers** : en L, un palier carré de côté `width` au coude ; en U, un palier de
  (2 × `width` + `gap`) × `width`. Calculés, jamais stockés.
- **Niveaux** : pose refusée sur le dernier niveau. Si le niveau du dessus est supprimé plus
  tard, l'escalier reste, affiché en rouge (« aucun niveau au-dessus »), sans trémie.
  Dupliquer un niveau ne copie pas ses escaliers. Les marches se recalculent quand une
  altitude ou une hauteur d'étage change.
- **Trémie** : calculée à partir de l'emprise de l'escalier (volées et paliers ; en L, un
  polygone en L) agrandie de `voidMargin` de chaque côté, **jamais stockée**.
  Elle perce les dalles des pièces du niveau du dessus : le modèle 3D donne à la dalle un
  polygone avec **trou intérieur** (extrusion d'une forme à trous, pas de calcul booléen).
- **Limite de la première version** : la trémie doit tenir entièrement dans une pièce ; sinon
  avertissement et dalle pleine (découpe entre polygones : idée pour plus tard).
- **Plan du niveau du dessus** : la trémie s'affiche en contour pointillé avec une croix.
- **Métrés** : surface de la pièce au tracé, trémie (m²), surface nette ; l'escalier donne
  nombre de marches, hauteur, giron et emmarchement en mm. Aucun prix.

### Métrés ajoutés

| Métré | Formule |
|---|---|
| Surface d'une ouverture | `width × height` |
| Surface murale nette | surface murale brute − Σ surfaces des ouvertures du mur |
| Métrés d'un niveau | mêmes tableaux, filtrés par `levelId` |
| Totaux du bâtiment | somme des niveaux |

### Modèle 3D (`src/features/building/`, fonctions pures)

Le document est d'abord traduit en un modèle neutre, **sans Three.js**, testable avec Vitest :
- chaque segment de mur → boîtes ; une ouverture coupe le segment en morceaux (trumeaux,
  allège sous la fenêtre, linteau au-dessus) : **pas de calcul booléen** ;
- chaque ouverture → cadre, vitres, vantaux ou panneaux (boîtes `fills`) **selon son style**
  (`src/features/building/openingFills.ts`) : les mêmes boîtes servent à la 3D, aux façades et aux
  coupes ; des traits sans volume (`marks` : triangle d'ouverture vers les gonds, flèche d'un
  coulissant, marque de l'oscillo-battant) ne sont dessinés qu'en façade ;
- chaque toiture dessinée → `roofs` (`src/features/building/roofModel.ts`) : un prisme par versant
  (dessus du versant poussé vers le bas de `slabThickness`) et par pignon (triangle au nu extérieur,
  poussé vers l'intérieur de l'épaisseur du mur dessous, jusqu'au dessous du versant) ; un toit plat
  dessiné est une dalle `roof`. Elle retire le toit plat automatique des pièces qu'elle couvre ;
- chaque pièce → dalle (polygone extrudé de `slabThickness`) à l'altitude de son niveau ;
- dernier niveau → toit plat sur l'emprise des pièces ;
- coordonnées en mm, plan (x, y) → 3D (x, z), hauteur → y.

Le composant 3D (`src/components/viewer3d/`) ne fait que dessiner ce modèle. Mise à jour
limitée à une fois par image (`requestAnimationFrame`), géométrie recalculée seulement pour
les éléments modifiés.

### Façades et coupes (`src/features/building/views/`)

- Façade = projection orthographique du modèle neutre sur un plan vertical (N, S, E, O selon
  `northAngle`). Faces cachées traitées par **algorithme du peintre** : on trie les faces de
  la plus lointaine à la plus proche et on les dessine remplies de blanc avec un contour. Les
  vues sont un `Drawing` (polygones, lignes, textes en mm réels) affiché en SVG et imprimé en PDF
  vectoriel (`src/features/building/views/drawing.ts`), pas dans Konva.
- Coupe = même principe, limité à ce qui est derrière la ligne de coupe ; les sections
  coupées (intersection des boîtes avec le plan de coupe) sont remplies en noir.
- Les vues sont **calculées**, jamais stockées dans le document.
- Toitures (M10 bis) : chaque prisme de toiture (versant, pignon) donne ses faces planes, inclinées
  ou non ; une face est dessinée si elle est tournée vers la personne qui regarde et n'est pas vue
  par la tranche. En coupe, la section d'un prisme (convexe) est l'enveloppe des points où ses
  arêtes traversent le plan, en noir ; ses faces derrière le plan sont découpées par le plan. Une
  toiture coupée reçoit la cote d'altitude de son faîtage.

### Écran de l'éditeur (mode bâtiment)

- À gauche : outils ; au centre : plan du niveau actif ; à droite : panneaux habituels, et
  panneau 3D ouvrable, redimensionnable.
- En haut du canevas : sélecteur de niveau.
- Bouton « Planche » : vue d'ensemble en lecture seule (niveaux, façades, coupes côte à côte),
  exportable en PDF.

### Import et export (M11), partage (M13)

- DXF exporté : unités mm (`$INSUNITS = 4`), calques `MURS`, `PIECES`, `OUVERTURES`, `COTES`,
  `AXES`, `MOBILIER`, `ESCALIERS`, `PLATEFORMES`, `TOITURES`, `CHEMINEES` (M11 bis) ; un fichier par niveau (D60), plusieurs niveaux réunis dans un .zip.
- DXF importé : lignes, polylignes, arcs, cercles, blocs convertis en éléments `line` liés par
  `groupId` (D62) et verrouillés, sous les autres éléments du niveau actif. M11 bis : les textes
  (TEXT, MTEXT) deviennent des éléments `text` verrouillés du même `groupId` (champ facultatif).
- glTF : `GLTFExporter` fourni par `three`.
- Partage : table Supabase `shares` (jeton aléatoire, projet, actif, mot de passe haché
  optionnel, expiration), RLS activé ; la lecture publique passe par une fonction Postgres
  qui vérifie le jeton. Ajout à `supabase/schema.sql` au jalon M13.

## Variables d'environnement

```
VITE_SUPABASE_URL=        # M13
VITE_SUPABASE_ANON_KEY=   # M13, clé anon uniquement
```

Sans ces variables, l'application fonctionne en mode local (pas de bouton de connexion).

## Hébergement

- **Cloudflare Pages** (M12) : dossier `dist`. Commande de build `npm run build` depuis le lot U2a de
  M24 bis (une seule installation npm, ADR 0008) : voir `docs/05-INSTALLATION.md`. Ajouter une règle de
  redirection SPA : fichier `public/_redirects` contenant `/* /index.html 200`.
- **Supabase** (M13) : offre gratuite. Attention : un projet gratuit inactif peut être mis en
  pause ; vérifier les limites actuelles sur le site de Supabase.
- **Temps réel** (M14) : **Cloudflare Workers + Durable Objects** (décision D68). Cloudflare Pages ne
  garde pas de connexion WebSocket ouverte : le serveur temps réel est un Worker séparé, dans le même
  compte Cloudflare, avec l'offre gratuite. Voir « Collaboration temps réel (M14) » ci-dessous.

## Collaboration temps réel (M14)

Décisions de l'utilisateur du 2026-11-12 : hébergement Cloudflare Workers + Durable Objects (D68),
invitation par lien (D69), annuler / rétablir limité à ses propres modifications (D70).

### Serveur temps réel

- Dossier `collab-server/` à la racine, **séparé de l'application** (son propre `package.json` et son
  `wrangler.jsonc`) : l'outil `wrangler` et le code du Worker ne s'ajoutent pas aux dépendances de
  l'application. Déploiement indépendant de Cloudflare Pages.
- **Un Durable Object par projet** (nom = identifiant du projet) : il garde le `Y.Doc` en mémoire, relaie
  les mises à jour et la présence (protocole de synchronisation Yjs et `awareness`), utilise l'API de
  mise en veille des WebSocket (pas de coût quand personne n'édite) et stocke l'état Yjs dans son propre
  stockage (SQLite). Point d'entrée : `wss://<worker>/room/<projectId>`.
- **Authentification** : le navigateur envoie son jeton de session Supabase à l'ouverture de la
  connexion. Le Worker n'a **aucun secret** : il demande à Supabase, avec ce jeton, le rôle de la
  personne sur le projet (fonction `my_project_role`, règles RLS appliquées par Supabase). Pas de rôle :
  connexion refusée. Rôle « lecteur » : les mises à jour envoyées par cette connexion sont ignorées.
- Mise en œuvre (lot C) : le jeton voyage dans l'en-tête `Sec-WebSocket-Protocol` (`fabrics-collab, <jeton>`),
  jamais dans l'adresse ; le Worker répond 401 (jeton refusé), 403 (aucun rôle) ou 502 (Supabase injoignable).
  Le rôle est vérifié **à l'ouverture** seulement : un membre retiré garde sa connexion ouverte jusqu'à ce
  qu'il la ferme. La présence est relayée sans objet `Awareness` côté serveur (son minuteur empêcherait la
  mise en veille). Stockage : un snapshot découpé en morceaux de 512 Ko + les mises à jour suivantes,
  compactés toutes les 500 mises à jour. Code : `collab-server/src/` ; essai local complet : `npm run smoke`.
  **Jamais de clé `service_role`**, ni dans le navigateur ni dans le Worker.
- Persistance (lot F) : les éditeurs continuent d'enregistrer le document complet dans Supabase par
  l'enregistrement automatique existant ; le Durable Object garde l'état vivant. Règles précises dans
  « Persistance et reprise après coupure (lot F) » ci-dessous.

### Membres et invitations (lot B)

- Table `project_members` (projet, compte, rôle `viewer` ou `editor`) ; le propriétaire reste
  `projects.owner_id`. Les règles RLS de `projects` sont étendues : un membre lit le projet, un éditeur le
  modifie ; seul le propriétaire le supprime et gère les membres.
- Invitation **par lien** (`/i/<jeton>`), jamais par adresse e-mail (pas de recherche de comptes) :
  table `project_invites` (jeton tiré par la base, projet, rôle, expiration, désactivable), fonction
  `accept_invite(jeton)` qui ajoute la personne connectée comme membre. Même principe de sécurité que le
  partage en lecture seule (lien public, aucune table lisible par un visiteur).
- L'accueil gagne une rubrique « Partagés avec moi ».

### Liaison Yjs et éditeur (lot D)

- L'éditeur garde `editorStore` comme source pour l'interface. Les modifications locales sont traduites en
  opérations Yjs ; les modifications distantes sont appliquées au document de l'éditeur.
- Représentation : `elements` = un `Y.Array` d'identifiants (l'ordre est l'ordre d'affichage) et un
  `Y.Map` identifiant → élément (un `Y.Map` par élément, une clé par propriété : deux personnes qui
  modifient deux propriétés différentes du même élément ne s'écrasent pas ; les listes comme `points`
  sont des valeurs atomiques). Niveaux, page et réglages du plan : des `Y.Map` de même nature.
- **Annuler / rétablir** (D70) : `Y.UndoManager` limité aux modifications d'origine locale. L'historique
  actuel (documents entiers) est remplacé par celui-ci quand une session de collaboration est ouverte.
- Un projet sans autre participant reste utilisable sans serveur temps réel : la collaboration ne doit
  jamais être obligatoire pour éditer.
- Mise en œuvre (lot D) : `src/features/collab/` (`yDocument.ts` = conversion et différence, `collabBinding.ts`
  = liaison, testés sans réseau) et `src/components/editor/useCollaboration.ts` (`y-websocket`, sans
  `BroadcastChannel`). Activée seulement avec un compte connecté et `VITE_COLLAB_URL`. L'ordre est un
  `Y.Array` d'identifiants (réconcilié en gardant la plus longue suite déjà dans l'ordre ; doublons
  ignorés à la lecture) ; les niveaux suivent le même modèle (`levelOrder` + `levels`). Pendant un geste
  en direct (`liveEditing`), rien n'est envoyé ni appliqué : tout part et arrive au lâcher. Premier
  arrivé sur une salle vide : il y envoie son document (origine non annulable) ; sinon la version du
  serveur remplace celle de l'éditeur.

### Présence (lot E)

- Chaque connexion publie dans `awareness` : `user` (identifiant du compte, nom, couleur, photo https), `cursor`
  (coordonnées du document, `null` hors canevas), `levelId` et `selection`. Nom et photo viennent des
  métadonnées du compte Supabase (`full_name` / `name`, `avatar_url` / `picture`), sinon la partie de l'e-mail
  avant le `@` ; **l'adresse e-mail n'est jamais envoyée**. Couleur : fonction stable de l'identifiant du compte.
- Tout état reçu est nettoyé et borné (`parsePresence`) : couleur `#rrggbb`, photo en https, 200 éléments au
  plus. Envoi limité à ~16 par seconde. Curseur et sélection ne s'affichent que sur le niveau que l'on regarde.
- Affichage : couche Konva non cliquable (masquée par les exports et la miniature) et avatars dans l'en-tête.
  Code : `src/features/collab/presence.ts`, `src/components/editor/{PresenceLayer,PresenceAvatars}.tsx`.


### Persistance et reprise après coupure (lot F)

- **Supabase reste la source durable ; la salle (Durable Object) est l'état vivant.** Aucun changement de
  schéma ni de serveur : tout se passe dans l'application.
- **Marque d'enregistrement.** `SupabaseRepository.save` renvoie l'heure du serveur (`updated_at`, donnée par
  le déclencheur de la base). Après chaque enregistrement réussi, cette heure est inscrite dans le document
  partagé (`meta.savedAt`, origine `SAVED_ORIGIN` : ni affichée, ni enregistrée à nouveau, ni annulable ; une
  heure plus ancienne ne remplace jamais une plus récente). Un enregistrement mis en attente hors connexion
  (`ResilientRepository`) ne note rien : le serveur ne l'a pas reçu.
- **Arrivée dans une salle déjà remplie** (`CollabBinding.start`) : si le projet ouvert par l'éditeur
  (`updatedAt`) est plus récent que `savedAt`, c'est lui qui est envoyé à la salle (différence appliquée avec
  l'origine non annulable `SEED_ORIGIN`) ; sinon (égal, plus ancien, ou salle sans marque) la version de la
  salle remplace celle de l'éditeur, comme avant. Limite : la comparaison mélange l'heure du serveur et, pour
  un projet revenu de la file hors connexion, l'horloge de l'appareil ; un décalage de quelques secondes ne
  change rien en pratique. Deux personnes qui travaillent hors connexion chacune de leur côté, puis rouvrent
  le projet dans des sessions séparées : la version enregistrée en dernier l'emporte (la fusion fine ne vaut
  que pendant une session ouverte en même temps).
- **Un seul enregistreur pour les modifications des autres.** Ses propres modifications, chacun les enregistre
  lui-même (`useAutosave`). Une modification reçue d'une autre connexion (`applyRemoteDocument(…, fromPeer =
  true)` ; annuler / rétablir ne compte pas comme « autre ») n'est enregistrée que par l'enregistreur désigné :
  la connexion au plus petit numéro Yjs parmi celles présentes (`saveLeader.ts`, recalculé à chaque changement
  de présence ; seul dans la salle : toujours soi). Si l'enregistreur part, le suivant reprend ce qu'il avait
  laissé passer. Une modification locale enregistre tout le projet : plus rien n'est alors « laissé ».
- **Reprise après coupure.** Yjs garde les modifications faites hors connexion dans le document local et les
  fusionne à la reconnexion. L'indicateur affiche « Hors ligne, modifications gardées » ; au retour, un message
  « Connexion retrouvée » s'affiche et un enregistrement est forcé (`collabStore.reconnections`). Fermer
  l'onglet pendant la coupure : l'enregistrement automatique (et sa file hors connexion) garde le projet sur
  l'appareil ; la marque ci-dessus règle la réouverture.
- Code : `src/features/collab/{saveLeader,collabSession}.ts`, `yDocument.ts` (`readSavedAt`, `writeSavedAt`,
  `isSavedAtOnly`, `isLaterThan`), `collabBinding.ts`, `useAutosave.ts`, `useCollaboration.ts`.

## Intégration de Pascal Editor (M17 → M25)

Décisions D75 à D79 du 2026-11-17 ; jalons dans `docs/03-ROADMAP.md`. Les sections « Modèle de
données » et « Mode bâtiment » ci-dessus décrivent l'état jusqu'à M16 ; pour les projets Plan, elles
sont remplacées à partir de M18 par la scène Pascal (après migration testée).

- **Source** : clone local `C:\Users\My PC\Documents\Projects\BIM Project`, commit `7f30521`, MIT.
  Copié en M17 dans `packages/pascal/`, puis déménagé en M24 bis (U2) : modules dans `packages/*`
  (renommés `@fabrics/*`), extensions dans `plugins/*`, composants de l'application dans `apps/editor`
  (avec ses ressources `public/` : objets, matériaux, HDRI, polices, sons). Journal des modifications
  d'avant le déménagement : `docs/history/pascal-changes.md`.
- **Monorepo** : workspaces npm (depuis M24 bis U2a ; une installation Bun séparée de M17 à U1) ;
  l'application Fabrics reste à la racine (Vite, qui lit les sources TypeScript des paquets). Versions figées
  par `package-lock.json` et les `overrides` (reprises du `bun.lock` de Pascal au lot U2a) ;
  correctifs (`three`, `three-bvh-csg`, `iwer`, dossier `patches/`) appliqués après `npm install` par
  `scripts/apply-patches.mjs` (`git apply`, sans `patch-package`). Tests des modules sous Vitest
  (`npm run test:modules`, `vitest.modules.config.ts`) et lint sous oxlint depuis le lot U3. `next/image` remplacé
  par un alias Vite ; Lingui reçoit un catalogue français.
- **Paquets navigateur** : `core`, `viewer`, `nodes`, `ifc-converter`, `editor` (composants).
  **Paquets Node** (jamais dans le bundle) : `mcp`, `cli`, `geometry-script` (exécutés par Node).
- **Source de vérité (D79)** : la scène Pascal (`Record<id, node>` + `parentId`, schémas zod) est le
  document des projets Plan, enregistré dans Supabase (`projects.document`), synchronisé par Yjs,
  versionné (M15), commenté (M16). Stockage en **mètres**, plan XZ, Y vers le haut ; **affichage et
  saisie toujours en cm, m², m³** (D83, `@fabrics/core/units`). Les projets Visuel gardent `FabricsDocument`.
  Jamais deux modèles éditables en même temps.
- **Lecture du plan (D88, M24 bis U5f)** : métrés, DQE, cotes, exports et vues lisent la scène par une seule
  fonction, `readPlan` (`src/features/scene/view/planReading.ts`), qui la rend en `FabricsDocument` (mm).
  À sens unique : on écrit dans la scène, jamais dans cette lecture, qui n'est jamais enregistrée. Garde :
  `src/architecture.test.ts`. Le chemin retour (`sceneBinding`, `nativeNodes`) part en U6 avec l'éditeur
  Konva des plans.
- **Interface (D80)** : l'interface et la prise en main de Pascal deviennent celles de Fabrics
  (accueil des projets, éditeur, réglages, import, connexion, aide). Les pages de `apps/editor`
  (Next.js) sont reprises **dans l'app Vite** : routes `react-router`, alias pour `next/image` et les
  autres modules `next/*`, textes en français par Lingui. Les fonctions de Fabrics y sont
  reconstruites (panneaux Métrés Client / Exécution, Commentaires, Historique, présence, partage,
  Exporter, DQE) ; leurs règles et calculs (`src/features/*`) ne changent pas. L'éditeur des projets
  Visuel reste à part, habillé dans le même style. Les anciens composants d'interface de Fabrics sont
  retirés au fur et à mesure (règle anti-duplication) : jamais deux interfaces actives pour un même écran.
  **D81** : effets visuels et sonores, navigation, options de navigation et UX de Pascal gardés tels
  quels (WebGPU et post-traitement, `howler`, `motion`, modes de caméra et de niveaux, WebXR, palette
  de commandes, modes d'accrochage).
- **Ce qui n'est pas repris** : persistance SQLite et routes serveur Next de Pascal (Supabase fait ce
  travail) ; la page de connexion de Pascal est reprise mais branchée sur Supabase Auth. Le code
  d'origine reste disponible dans l'historique Git (avant M24 bis U2).
- **Doublons à trancher en M17** (règle anti-duplication de `docs/03-ROADMAP.md`) : vue 3D Fabrics /
  `viewer` ; export IFC Fabrics / `ifc-converter` ; `jspdf` / `pdfkit` ; oxlint (Biome retiré en U3) ;
  `crypto.randomUUID()` / `nanoid` ; historique Fabrics + `Y.UndoManager` / `zundo` ; bibliothèque
  Fabrics / catalogue Pascal (fusion) ; `src/i18n/fr.ts` / Lingui ; composants d'interface Fabrics /
  Pascal (D80).
- **Contrats de données** (TypeScript, à préciser en M18 et M21) :
  `BuildingElementRef` (projet, révision, `elementId` stable, `ifcGlobalId`, type, niveau, version de
  géométrie, composition) ; `QuantityResult` (éléments sources, code, quantité, unité, règle et
  version, empreinte de la géométrie, déductions, avertissements, statut `validated | provisional |
  unsupported | missing_data`) ; `EstimateLine` (poste, libellé, quantités sources, quantité, unité,
  prix unitaire, devise, version du bordereau, montant).
- **Quantités (M21, 21.1)** : `src/features/measurements/quantities/`. `QuantityResult` porte une
  famille (`geometric` : forme exacte, toutes les ouvertures déduites par union ; `takeoff` : quantité
  de métré selon la convention, `docs/phases/M21-decisions.md`), un code (`wall.netArea`…), une grandeur
  (longueur, surface, volume, nombre), la valeur exacte en mm, mm², mm³ ou nombre, les éléments sources,
  la couche éventuelle et le niveau. Les quantités géométriques sont lues dans les métrés
  (`computeBuildingMeasurements`), sans second calcul de forme ; avec les réglages par défaut, la famille
  `takeoff` redonne les mêmes valeurs. Règle et version, traçabilité et statut : 21.2 à 21.4.
- **Règles numériques** : quantités calculées avant tout arrondi d'affichage ; brut et net distingués ;
  montants exacts (centimes entiers ou décimal exact, jamais de flottants), arrondis aux seuls points
  documentés.
- **IfcOpenShell** : script Python de validation (schéma, IDS, quantités) lancé en local et en CI,
  hors application. Un service hébergé (par exemple FastAPI) ne vient que par ADR.
- **IA (M25)** : opérations d'agent de Pascal derrière un Worker Cloudflare qui garde les clés ; aperçu
  des changements avant écriture ; MCP comme adaptateur facultatif.

## Historique de versions (M15)

Décisions D71 à D73 (voir `docs/PROGRESS.md`).

- Table `project_versions` : une ligne = une **étape** (état du document à la fin d'une fenêtre de 2 min de
  travail) : projet, `session_id`, document (copie complète), nom (`null` = automatique), auteurs (comptes
  qui ont modifié pendant l'étape), `started_at`, `saved_at`. RLS : lecture pour tout membre du projet
  (`my_project_role` non nul) ; aucune écriture directe depuis le navigateur.
- **Les versions automatiques sont faites par la base** (déclencheur `projects_record_version`, après chaque
  insertion ou modification du document) : l'étape en cours est prolongée tant qu'elle a moins de 2 min
  (document remplacé, auteur ajouté) ; sinon une nouvelle étape commence, dans la même session si la pause
  fait moins de 5 min et la session moins de 30 min, sinon dans une nouvelle session. Ainsi chaque
  enregistrement compte, quel que soit l'onglet ou la personne qui enregistre (y compris l'enregistreur
  désigné du lot F de M14 et la file hors connexion). Verrou par projet (`pg_advisory_xact_lock`) contre
  les écritures simultanées ; **une erreur dans le déclencheur n'empêche jamais l'enregistrement du projet**.
- Versions nommées : `create_named_version(projet, nom)` (copie l'état enregistré du projet) ;
  `rename_version(version, nom)` (nom vide : redevient automatique). Éditeurs et propriétaire seulement.
- Personnes : `project_people(projet)` renvoie identifiant, nom et photo (jamais l'e-mail complet) du
  propriétaire, des membres et des auteurs de versions, pour tout membre.
- Nettoyage (D72) à chaque nouvelle étape, sans tâche planifiée (`prune_project_versions`).
- Code : `src/features/versions/versionsLogic.ts` (regroupement jours → sessions → étapes, testé) et
  `versionsApi.ts` (lecture, nommer, renommer, personnes ; le document lu passe par `migrateDocument`).
- Panneau (lot B) : onglet « Historique » du panneau de droite, seulement avec un compte connecté
  (`HistoryPanel`, `HistorySessionItem`, `VersionNameInput`, `useVersions`). Liste relue à l'ouverture,
  toutes les 30 s et ~1,5 s après chaque enregistrement (pas de Supabase Realtime ici). « Nommer » attend
  la fin de l'enregistrement en cours (`waitForSaved`), car la base copie l'état enregistré. Avatars
  communs à la présence et à l'historique : `src/components/ui/UserAvatar.tsx`.
- **Aperçu** (lot C) : page `/p/:projectId/versions/:versionId` (`VersionPreviewPage`), pour tout membre.
  Le document de la version est chargé dans l'éditeur **sans** enregistrement automatique ni collaboration
  (`ReadOnlyViewer`, comme la page d'un lecteur) : l'aperçu ne peut rien modifier. Changements depuis la
  version précédente (`versionDiff.ts`, par identifiant d'élément : ajouté, modifié, supprimé ; clés comparées
  sans tenir compte de leur ordre) surlignés par `ChangesLayer` (couche non cliquable, absente des exports),
  via `versionPreviewStore`. Panneau de droite `ReadOnlySidePanel` (Historique + Métrés de la version), aussi
  sur la page d'un membre lecteur (D73).
- **Restaurer** (lot D, éditeurs et propriétaire) : l'aperçu garde le document en attente
  (`pendingRestore.ts`, en mémoire) et rouvre l'éditeur ; `usePendingRestore` attend la collaboration (sinon
  la version de la salle remplacerait la restauration ; sans connexion après 15 s : restauration annulée avec
  un message), attend la fin de l'enregistrement, crée la version nommée « Avant restauration de « … » »
  (échec : restauration annulée), puis `replaceDocument` : une modification normale (historique d'annulation,
  collaboration en direct).
- **Faire une copie** (lot D, tout membre) : nouveau projet à son nom (`duplicateProject`) avec le document
  de la version. Limite : les images restent dans le dossier du propriétaire d'origine ; elles ne
  s'affichent plus si la personne quitte le projet d'origine.
- Les commentaires (M16) ne font pas partie des versions.

## Commentaires ancrés (M16)

Décision D74 (voir `docs/PROGRESS.md`).

- Table `project_comments`, **hors du document** : rien dans les exports, la miniature, les métrés, l'historique.
- Ancre : identifiant d'élément (le commentaire suit l'élément) ou point en mm, toujours avec le niveau ;
  élément supprimé → dernière position connue, mention « élément supprimé ».
- Texte simple (jamais interprété comme HTML), 2000 caractères au plus ; réponses par `parent_id` (un niveau).
- Direct : Supabase Realtime (`postgres_changes`) sur la table, filtré par projet, RLS appliquée.
- Table `project_comments` (lot A) : `parent_id` nul = commentaire (avec `x`, `y` obligatoires, `level_id`,
  `element_id` facultatif) ; réponse = ni position ni ancre (contraintes de la table) ; une réponse répond à un
  commentaire de premier niveau du même projet (déclencheur). RLS : lecture, création : tout membre (auteur =
  compte connecté, jamais fourni par le navigateur) ; texte : l'auteur ; suppression : l'auteur ou le
  propriétaire (les réponses suivent, cascade) ; résoudre ou rouvrir : tout membre, par `set_comment_resolved`
  (premier niveau seulement). Droits par colonne : seuls `body` se modifie et les colonnes d'ancrage se créent.
  `project_people` renvoie aussi les auteurs de commentaires.
- Code : `src/features/comments/commentsLogic.ts` (fils, numéros d'épingles stables à l'ajout, filtres,
  `pinPosition` : l'épingle suit le centre de l'élément, ou reste à sa dernière position si l'élément a été
  supprimé) et `commentsApi.ts` (lister, créer, répondre, modifier, supprimer, résoudre). Les numéros suivent
  l'ordre de création : supprimer un commentaire renumérote ceux qui le suivent.
- Poser un commentaire (lot B) : outil `comment` (touche C, famille « Commentaire » de la barre d'outils),
  proposé seulement avec un compte connecté. Le clic est interprété par `commentTargetAt`
  (`commentTarget.ts`) : l'élément visible du niveau affiché sous le clic (mur : proche de son axe ; autres :
  leur emprise, avec 8 px de marge ; le plus petit gagne, un mur l'emporte sur une pièce), sinon un point
  libre. Le commentaire est **attaché à l'élément** (D74 précisée le 2026-11-15). `commentsStore` garde les
  commentaires, les personnes et le brouillon ; `useComments` les lit à l'ouverture et toutes les 30 s (le
  direct arrive au lot E). Épingles : `CommentPinsLayer`, une couche Konva après la première (donc masquée par
  les exports et la miniature) ; bulle de saisie : `CommentComposerOverlay` (HTML). Les commentaires ne passent
  pas par l'historique d'annulation du plan. Limite : la visée d'un élément utilise sa boîte englobante
  (sauf les murs), imprécise pour une pièce en L ou un contour en diagonale.
- Fils et panneau (lot C) : onglet « Commentaires » du panneau de droite (avec un compte connecté), pastille =
  fils ouverts. `CommentsPanel` : filtre Ouverts / Résolus / Tous, fils du plus récemment commenté au plus
  ancien (`sortByActivity`). Cliquer un fil (liste) ou une épingle (plan) l'ouvre (`commentsStore.selectedThreadId`) :
  `focusThread` affiche son niveau et centre la vue sur l'épingle sans changer le zoom ; l'épingle ouverte est
  cerclée. `CommentThreadView` : commentaire et réponses, résoudre / rouvrir (`set_comment_resolved`), modifier
  (auteur seulement), supprimer (auteur, ou propriétaire : `canDeleteComment`, avec confirmation ; les réponses
  suivent), répondre (`CommentReplyBox`). Les boutons suivent les mêmes règles que la base, qui reste le garde-fou.
  Après chaque action le store est mis à jour avec la réponse du serveur ; la relecture toutes les 30 s corrige
  le reste. Un fil supprimé par quelqu'un d'autre pendant qu'il est ouvert : retour à la liste.
- Membres lecteurs (lot D) : la page `SharedProjectPage` (`/p/:id`, rôle lecteur) charge les commentaires
  (`useComments`) et passe `comments` à `ReadOnlyViewer` : épingles visibles (`EditorStage showComments`), bouton
  « Commenter » dans l'en-tête, onglet « Commentaires » (`ReadOnlySidePanel comments`, même onglet actif que
  l'éditeur : `editorStore.sidePanelTab`), bulle de saisie, réponses, résoudre ; modifier et supprimer ses propres
  commentaires (règles de la base). Avec l'outil actif la scène ne se glisse plus (un clic pose un commentaire) :
  on le quitte avec le même bouton. Rien de tout cela sur le lien public `/s/…` ni dans l'aperçu d'une version.
- En direct (lot E) : `useComments` s'abonne à Supabase Realtime (`postgres_changes`, table `project_comments`,
  filtre `project_id`, règles d'accès de la table appliquées). Ajouts et modifications (nouveau commentaire,
  réponse, texte modifié, fil résolu ou rouvert) arrivent chez les autres sans recharger : chaque ligne reçue
  est vérifiée (`parseCommentRow`) puis ajoutée ou remplacée dans le store. **Les suppressions ne sont pas
  écoutées** (Supabase n'applique pas les règles d'accès aux événements de suppression) : elles apparaissent à la
  relecture complète. Relecture complète à chaque (re)connexion du direct (reprise après coupure) et toutes les
  30 s (filet de sécurité). Un auteur encore inconnu déclenche la relecture des noms et photos.
