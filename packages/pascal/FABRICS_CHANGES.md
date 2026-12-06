# Modifications de Fabrics dans ce dossier

Ce dossier est une copie de Pascal Editor (https://github.com/pascalorg/editor, MIT), commit
`7f30521` (« Initial Pascal Editor source »), faite le 2026-11-17 (jalon M17 de Fabrics).
La structure du dépôt d'origine est gardée telle quelle : ses tests et scripts utilisent des
chemins relatifs à sa racine (`apps/editor/public`, `packages/*`…).

Toute modification de Fabrics dans ce dossier est notée ici, la plus récente en haut.

## Non copiés

- `.git`, `node_modules`, `.next`, `.turbo`
- Réglages d'outils et d'agents : `.claude`, `.claude-plugin`, `.codex`, `.codex-plugin`, `.cursor`,
  `.cursor-plugin`, `.devcontainer`, `.vscode`, `.githooks`
- `ROADMAP_CLAUDE_PASCAL_IFCOPENSHELL_REVIT_QUALITY.md` : document de l'utilisateur, pas de Pascal ;
  intégré à `docs/03-ROADMAP.md` de Fabrics

## Copiés mais non versionnés

- `apps/ifc-converter/public/test-ifc-files/*.ifc` : tests locaux seulement (voir
  `THIRD_PARTY_NOTICES.md` à la racine de Fabrics)

## Ajoutés par Fabrics

- `FABRICS_CHANGES.md` (ce fichier)
- `.fabrics/known-failures-win32.json` : référence des tests en échec relevée dans le dossier
  d'origine, utilisée par `npm run test:pascal` (ADR 0002)

## Modifications

Le code est installé par Bun dans ce dossier (`npm run install:pascal`, `bun.lock` gelé), qui applique
lui-même ses correctifs (`patches/`). Un essai d'intégration par workspaces npm a été abandonné le
2026-11-18 (ADR 0002). Après une modification ici : `npm run build:pascal`, puis `npx vite --force`.

### 2026-11-18 — M19 B4 : limite de propriété en mm

- `packages/editor/src/components/ui/sidebar/panels/site-panel/index.tsx` : quand l'hôte impose les
  millimètres, coordonnées et périmètre de la limite de propriété en mm entiers (pas de 100 mm), surface
  à 2 décimales. Sans réglage de l'hôte : inchangé.

### 2026-11-18 — M19 B1 : unités d'affichage réglables par l'application hôte

Fabrics affiche toujours les longueurs en mm et les surfaces en m² à 2 décimales. Sans réglage de
l'hôte, Pascal se comporte exactement comme avant (mètres, 1 décimale, menu d'unités visible).

- `packages/core/src/utils/measurement-format.ts` : `configureMeasurementDisplay()` /
  `getMeasurementDisplayDefaults()` (notation métrique, décimales des surfaces, `locked`) ; valeurs par
  défaut de `formatLinearMeasurement` et `formatAreaLabel` lues à chaque appel.
- `packages/core/src/lib/floorplan/context.ts`, `packages/nodes/src/{beam,item}/floorplan.ts`,
  `packages/nodes/src/wall/contextual-dimensions.ts` : repli sur la notation de l'hôte au lieu de
  `'meters'`.
- `packages/viewer/src/ui/lib/room-area.ts` : décimales des étiquettes de pièces de l'hôte.
- `packages/editor/src/lib/floorplan/open-wall-ends.ts`,
  `packages/editor/src/components/editor/node-arrow-handles.tsx`,
  `packages/editor/src/components/ui/helpers/contextual-helper-panel.tsx` : en mm quand l'hôte
  l'impose (au lieu de « 4 cm », « 0.5m », « Grille : 0,50 m »).
- `apps/editor/components/viewer-toolbar.tsx` : sous-menu « Unités » masqué si l'hôte verrouille
  l'unité.

## M19 B7 — textes en dur de Pascal passés par Lingui

- `scripts/i18n.ts` : fournisseur de traduction `I18N_PROVIDER=file` (+ `I18N_FILE`, `I18N_MODEL`) qui lit
  `i18n/fabrics-fr.json` (traductions françaises écrites à la main) au lieu d'appeler une IA ; les entrées
  restent `fuzzy` + `Review: required`. Commande :
  `I18N_PROVIDER=file I18N_MODEL=claude-sonnet-5-5 I18N_FILE=i18n/fabrics-fr.json bun scripts/i18n.ts translate fr`.
- `i18n/fabrics-fr.json` : traductions françaises de B7 ; `i18n/literal-baseline.json` réduite.
- Les catalogues `es`, `ja`, `zh-CN` ne reçoivent pas les nouveaux textes (Fabrics est en français
  seulement) : `i18n:check` signale ces textes manquants ; `check:all` de Fabrics ne l'appelle pas.
- Zone `packages/viewer` : textes convertis par le codemod de Pascal (`glb-scene`, `perf-panel`,
  `unsupported-gpu-fallback`, `scene-loader`, `walkthrough-hud`, `floorplan-dimension-renderer`).
- Zone `packages/nodes` : `block/{panel,selection}`, `construction-dimension/panel` (libellés des listes en
  descripteurs `/* i18n */`, rendus par `i18n._(option.label)`), `measurement/{selection,tool}`,
  `spawn/panel`, `wall/move-endpoint-tool`.
- Zone `packages/editor` (lot automatique, 321 textes) : palette de commandes, panneaux matériaux et terrain,
  réglages (export, audio, scène, import), capture de vue, modules, aide du plan d'étage, etc. Les durées
  en pieds (« 8 ft ») sont affichées en mm (« 2 438 mm »). Restent 76 textes à passer à la main
  (constantes de module, gabarits à plusieurs valeurs) : voir l'étape suivante.
- Cas manuels de `editor` et `viewer` : listes de libellés en descripteurs `/* i18n */` (peinture de matériau,
  terrain, thème, types d'éléments de l'import, animation de construction) ; repli du `ErrorBoundary` en
  composant fonction ; messages à valeurs nommées (« Réf. {value} », « Cibler l'unité : {name} »…) ;
  `noticeText` (`lib/floor-region-session.ts`) traduit l'avis « Choisissez d'abord un matériau » à l'affichage ;
  verbes et noms de repli de la visite guidée (`walkthrough-hud.tsx`).
- Non traduits volontairement : contenu de catalogue (`catalog-items.tsx`, « Intensity »), panneau de
  performance pour développeurs (`perf-panel.tsx`), noms de raccourcis souris (déjà traduits par `toolHintKey`).
- Reste à faire : boîtes de confirmation de suppression (`delete-confirmation-dialog.tsx`, phrases
  composées avec accords), noms par défaut (« Wall 1 ») de `packages/core`, `apps/editor` (non utilisé).
- Noms par défaut des outils (« Wall 3 », « Door 1 », « Roof 2 »…) : restent en anglais dans la scène (la
  numérotation et le MCP les lisent, comme le catalogue des pièces) et s'affichent traduits.
  `viewer/src/ui/lib/room-name-messages.ts` : `DEFAULT_NODE_NAME_MESSAGES`, consulté par `displayRoomName` et
  `editedRoomName` après le catalogue des pièces ; exporté par `viewer/src/ui/index.ts`.
  `editor/src/components/ui/panels/panel-wrapper.tsx` (titre des panneaux) et `node-display.ts`
  (barre de sélection) passent le nom par `displayRoomName`.
- `editor/src/components/editor/delete-confirmation-dialog.tsx` : chaque phrase est un message ICU entier
  (pluriels `one` / `other`, plus `many` en français), au lieu de morceaux anglais assemblés (`count`,
  pronoms `it/them`). `deleteConfirmationContent` et `hostedSummary` prennent un traducteur facultatif
  (anglais par défaut : les tests existants vérifient le même texte) ; noms de pièces par `displayRoomName` ;
  surface perdue formatée selon la langue (`formatNumber`).

## M22 — exportateur IFC : ajouts de l'application hôte

- `packages/ifc-converter/src/export/extensions.ts` (nouveau) : `IfcExportExtensions` (jeux de propriétés,
  jeux de quantités `IfcElementQuantity` en longueur, surface, volume ou nombre, et classification
  `IfcClassification` + `IfcClassificationReference`), indexés par identifiant de nœud et écrits sur les
  produits IFC du nœud. Fabrics y met ses quantités de métré, sa propriété `Fabrics.ElementId` et les
  codes Uniclass 2015.
- `scene-to-ifc.ts` : entrée facultative `extensions` ; le résumé donne aussi `products` (classe IFC et
  GlobalId de chaque produit écrit, par nœud) et `unmatchedExtensions` (nœuds sans produit). Sans
  `extensions`, le fichier écrit est inchangé.
- `step.ts` : `StepWriter` retient le type et le premier attribut de chaque entité (`typeOf`,
  `firstStringOf`) pour ce résumé.
- Tests : `tests/export-extensions.test.ts` ; `tests/export-step-check.ts` connaît les nouvelles entités.
- `packages/editor/src/lib/ifc-export.ts` : crochet `setIfcExportHost` (exporté par `src/index.tsx`). L'hôte
  reçoit les nœuds de la scène et rend la copie à exporter, ses ajouts, des types exclus et ses propres
  remarques (en français dans Fabrics). Sans hôte, rien ne change.

## Hors jalon (2026-11-27) — raccourcis Fabrics + Revit (D82)

- `packages/editor/src/lib/fabrics-shortcuts.ts` (nouveau) + test : une lettre par outil (anciennes
  touches de Fabrics : V, W, P/Z, B, F, D, A, O, M, G, X) et les codes Revit à deux lettres (WA, RM, DR,
  WN, DI, GR, CM, ST, RF, SB, PT, CO, RO, DE, ZF). Une lettre qui commence un code attend 400 ms ; R, C et
  S gardent leur action immédiate de Pascal et laissent 800 ms pour la seconde lettre.
- `hooks/use-keyboard.ts` : `handleKeyDown` lit d'abord les lettres et les codes (`decideLetter`,
  `runShortcutCommand`), puis passe la main à l'ancien gestionnaire (`handleSceneKeyDown`). Les branches
  `f` (catalogue), `z`, `m`, `v`, `b` (mur), `x`, `p` (peinture), `g` sont retirées de l'ancien gestionnaire.
  Maj+D, Maj+W, Maj+S, Maj+R restent.
- `lib/keyboard-pan.ts` : la vue se déplace avec les **flèches** (et non plus W/A/S/D), seulement quand
  rien n'est sélectionné (sinon les flèches décalent le mur sélectionné). Tests mis à jour.
- `lib/tool-shortcuts.ts` : `TOOL_SHORTCUT_KEYS` aux lettres de Fabrics, `TOOL_REVIT_CODES` ; les bulles
  d'aide affichent « Mur (W · WA) ».
- `components/editor/floorplan-panel.tsx` : `camera-controls:fit-scene` recadre aussi le plan 2D quand la
  3D n'est pas affichée (code ZF).
- `keyboard-shortcuts-dialog.tsx` : liste réécrite (outils avec lettre et code Revit en tête), actions et
  notes passées par Lingui (elles étaient en anglais en dur) ; traductions dans `i18n/fabrics-fr.json`.
- `nodes/src/__tests__/duplicate-hosted-mounted.test.tsx` : le cas « changer d'outil » passait par la touche
  `P` (Peinture) ; la Peinture est maintenant le code `PT`, et un déplacement en 3D garde `T` pour pivoter
  l'objet tenu. Le test appelle `runShortcutCommand('paint')`. Limite connue : pendant un déplacement en 3D,
  taper `P` `T` pivote l'objet au lieu d'ouvrir la Peinture.

## M24 (2026-11-30) — performance de l'union de polygones (24.5)

- `packages/core/src/lib/polygon-union.ts` : tests de boîtes englobantes avant les tests exacts, avec
  une marge de 1 mm (`BOX_MARGIN`), bien plus large que la tolérance `EPSILON` : deux arêtes dont les
  boîtes sont séparées ne sont plus comparées en détail (`buildEdges`), un milieu de morceau hors de la
  boîte d'un polygone n'est plus testé contre lui (`buildBoundarySegments`). Résultat inchangé ;
  l'emprise d'un niveau de 250 murs est calculée plusieurs fois plus vite (emprises, dalles de niveau,
  quantitatif et DQE de Fabrics). Tests existants de `polygon-union.test.ts` inchangés et verts.

## M24 (2026-12-04) — détail des cotes automatiques (plan Client de Fabrics)

- `packages/core/src/lib/floorplan/context.ts` : `FloorplanDimensionDetail` (`complete` | `overall`),
  `DEFAULT_FLOORPLAN_DIMENSION_DETAIL`, `normalizeFloorplanDimensionDetail` ; champ `dimensionDetail` dans
  l'extension de contexte du plan et dans `FloorplanViewState`.
- `packages/nodes/src/wall/construction-dimensions.ts` : `buildLevelWallConstructionDimensionPlan` prend un
  4e paramètre `detail`. En `overall`, une façade ne garde que sa cote `overall` (placée sur la première
  ligne), un mur intérieur seulement sa cote `interior-overall`, et un mur extérieur n'a plus de cotes
  intérieures. Test ajouté dans `construction-dimensions.test.ts`.
- `packages/nodes/src/wall/floorplan.ts` : `WallFloorplanLevelData.overallConstructionDimensions`
  (construit à la première lecture) ; `buildWallFloorplan` le lit quand `dimensionDetail === 'overall'`.
- `packages/editor/src/store/use-floorplan-annotation-visibility.ts` : `dimensionDetail` mémorisé +
  `setDimensionDetail`.
- `editor-2d/renderers/floorplan-registry-layer.tsx` et `lib/floorplan/floorplan-export.tsx` : le réglage est
  transmis au contexte du plan (dépendances du cache comprises) et à l'export PDF du plan.
- `packages/editor/src/components/editor/index.tsx` (2026-12-04) : la vue 3D cachée n'est plus en
  `display: none` mais gardée à sa taille, invisible et inerte (`hidden3dStyle`). Ouvert directement en 2D,
  le canevas 3D ne démarrait jamais : `ToolManager` (outils Porte, Fenêtre…) n'était pas monté et ces
  outils ne posaient rien sur le plan 2D.

## M24 (2026-12-04) — noms des préréglages de mur en français

- `packages/editor/src/components/ui/wall-type/wall-preset-labels.ts` : `wallPresetLabel(i18n, preset)`, noms
  des préréglages de `WALL_ASSEMBLY_PRESETS` passés par Lingui (ids `editor.wallPreset.*`) ; exporté par
  `editor/src/index.tsx`. Le `label` anglais de `core` reste inchangé (MCP, tests).
- `nodes/src/wall/panel.tsx` (liste « Préréglage ») et `editor/.../wall-type-menu.tsx` (nom affiché) l'utilisent.
- Traductions dans `i18n/fabrics-fr.json` (épaisseurs en mm : montant 2x4 = 89 mm, 2x6 = 140 mm,
  bloc CMU 8" = 194 mm) ; seules ces 8 entrées sont ajoutées à `locales/fr/messages.po`.
- Rappel : Fabrics charge `src/i18n/pascalTexts.ts` (et non `locales/fr/messages.ts`) : après tout ajout au
  catalogue français, lancer `node scripts/compile-pascal-texts.mjs` à la racine de Fabrics.

## Lot Performance 2 (2026-12-04) — systèmes des modules chargés au premier élément

- `packages/viewer/src/components/viewer/registered-systems.tsx` : le système d'un type de nœud apporté par un
  module (arbres, environnement, paysage, piscine, salle de bain…) n'est monté qu'à partir du moment où la scène
  contient un nœud de ce type (`pluginKindsInScene`), puis reste monté. Avant, il l'était dès que le module était
  installé, même sur un plan vide : le système des arbres chargeait `ez-tree` (environ 4 Mo) à l'ouverture de
  chaque plan. Les nœuds intégrés (`pascal:core` et ceux enregistrés sans module) ne changent pas.
- Test ajouté dans `registered-systems.test.tsx` (rien n'est chargé sans nœud, chargement au premier nœud,
  système gardé après suppression).

## Correctifs du 2026-12-04 (retours de l'utilisateur)

- `packages/editor/src/hooks/use-keyboard.ts` : `isToolOwnedLetter(letter)`. Une lettre qu'un outil armé lit
  lui-même n'est plus prise par les raccourcis à une lettre : pendant la pose d'une porte ou d'une fenêtre,
  `O` (type) et `L` (style) ; pendant le tracé d'une toiture, `P` (surface de pose). Avant, `O` ouvrait le
  catalogue d'objets et `P` l'outil Pièce. Test ajouté dans `use-keyboard.test.ts`.
- `packages/core/src/systems/wall/wall-assembly.ts` : deux préréglages en tête de `WALL_ASSEMBLY_PRESETS`,
  `fabrics-brick-200-rendered` (enduit 10 mm + brique 200 mm + enduit 10 mm = 220 mm) et
  `fabrics-cmu-200-rendered` (même chose en parpaing), au format F2 ; `FABRICS_DEFAULT_WALL_PRESET_ID`
  (exporté par `core/src/index.ts`). Noms français dans `wall-preset-labels.ts`, `i18n/fabrics-fr.json` et les
  deux `messages.po`. Tests adaptés : `wall-types.test.ts` (liste des préréglages extérieurs),
  `level-wall-copy.test.ts` (préréglage cherché par son id au lieu du premier de la liste).
- `packages/editor/src/store/use-editor.tsx` : `fabricsDefaultWallToolDefaults()`. L'outil Mur part de la
  composition brique 220 mm (avant : mur nu de 100 mm, sans composition) ; quitter l'outil Mur y revient au lieu
  de vider ses réglages. `wall-pull.test.ts` adapté.
- Trait du mur = face extérieure (comme « face de finition extérieure » de Revit) :
  `core/src/systems/wall/wall-inside-justification.ts` (`justificationInsidePolygon`,
  `justifyWallsInsidePolygon`, + tests). Une forme fermée validée met l'épaisseur de ses nouveaux murs à
  l'intérieur du trait (`justification`) : `nodes/src/wall/rectangle-command.ts` (Rectangle),
  `editor/src/lib/wall-polygon-draft.ts` (Polygone fermé), `editor/src/lib/wall-chain-inside.ts`
  (`justifyClosedWallChain`, Murs refermés sur leur premier point, appelé par `floorplan-panel.tsx` et
  `nodes/src/wall/tool.tsx`, historique en pause : un seul Ctrl+Z). Un mur seul ou une suite ouverte reste centré.
- `packages/editor/src/components/editor-2d/renderers/floorplan-dimension-edit-overlay.tsx` : la case de saisie
  d'une cote reste ouverte après un double-clic (l'utilisateur double-clique pour modifier une cote) : ses clics ne
  remontent plus au plan (portail React), et une perte du curseur dans les 600 ms qui suivent l'ouverture
  (`OPEN_GRACE_MS`) la remet dans la case au lieu de la fermer.
- `packages/editor/src/lib/floorplan/dimension-drive.ts` : `parseDimensionInput`, un nombre tapé sans unité en
  métrique est en **mm** (règle de Fabrics) et non plus en mètres : `2500` tapé dans une cote envoyait le mur à
  2,5 km. Une espace entre milliers (`8 200`) est acceptée. Sert aussi à la saisie de taille d'une pièce
  (`room-handles.tsx`). Tests de `dimension-drive.test.ts` adaptés.

## 2026-12-05 — Longueurs en centimètres (choix de l'utilisateur, remplace les mm)

- Notation métrique `centimeters` ajoutée à côté de `meters` et `millimeters` (types, `ConstructionDimensionMetricNotation`,
  `METRIC_NOTATIONS` de `use-viewer.ts`, option du panneau de cote). Nouvelles aides dans
  `core/src/utils/measurement-format.ts` : `isMetricNotation`, `normalizeMetricNotation`, `fineMetricUnit`
  (cm : facteur 100, une décimale ; mm : facteur 1000, sans décimale). `formatLinearMeasurement` écrit `280cm`,
  `280,5cm`. `floorplan/context.ts` garde la notation `centimeters` au lieu de la ramener aux mètres.
- Branches « mm » généralisées aux cm : `linear-display.ts` (+ `minPrecision` : pas de `,0` inutile, lu par
  `metric-control.tsx` et `slider-control.tsx`), `node-arrow-handles.tsx`, `contextual-helper-panel.tsx`,
  `site-panel/index.tsx`, `open-wall-ends.ts`, `point-ask/describe-target.ts`, `use-placement-typing.ts`,
  `nodes/src/cabinet/dimension-input.ts`, `nodes/src/shared/construction-length.ts` (cm quand la notation est
  `centimeters`, explicite ou réglée par l'hôte).
- `editor/src/lib/floorplan/dimension-drive.ts` : un nombre nu tapé dans une cote est en **cm** (`280` = 2,80 m).
- `nodes/src/cabinet/panel.tsx` et `run-panel.tsx` : messages `aboveCeiling` et `fillerPlanSide` sans unité en dur,
  valeur formatée par `formatLinearMeasurement` (catalogues de toutes les langues adaptés).
- Traductions françaises (`i18n/fabrics-fr.json`, `fr/messages.po`) : préréglages de murs, raccourcis, aides
  et hauteurs de niveau en cm.

### 2026-12-05 — cotes enregistrées en mètres affichées en cm

- `core/src/utils/measurement-format.ts` (`formatLinearMeasurement`) et `nodes/src/shared/construction-length.ts` : quand l'hôte verrouille la notation (`configureMeasurementDisplay({ locked: true })`), elle passe avant celle que porte chaque cote (`meters` par défaut) ou celle passée en argument.
- `nodes/src/fence/floorplan.ts` : l'étiquette de longueur d'une clôture passe par `formatLinearMeasurement` (était `…m` en dur).
- `nodes/src/construction-dimension/panel.tsx` : le choix « Notation métrique » d'une cote est masqué quand la notation est verrouillée.
- Test : `nodes/src/shared/construction-length-locked.test.ts`.
- `editor/src/components/ui/floating-level-selector.tsx` : les hauteurs proposées (« 2.5 m ») et la ligne « Sol · +0.00 » sont écrites dans l'unité d'affichage et à la française (`250 cm`, `Sol · +20`).

## 2026-12-05 — Déplacer avec précision plusieurs murs alignés (M24 bis, lot P1)

- `editor/src/lib/aligned-wall-group.ts` (nouveau, + test) : `alignedWallGroup` dit si une sélection est formée de
  murs droits d'un même niveau posés sur une même ligne (parallèles à 0,6° près, axes à moins de la demi-épaisseur
  du mur le plus épais) et renvoie l'axe de déplacement.
- `editor/src/lib/room-handle-drag.ts` : `commitAlignedWallsPush(ids, axis, distance)` réutilise
  `planWallGroupPush` (murs reliés qui suivent, une seule étape d'annulation).
- `editor/src/lib/wall-nudge.ts` : les flèches du clavier poussent aussi un groupe aligné (1 cm par appui) ;
  `floorplanScreenDirection` donne le sens à l'écran d'une direction du plan.
- `editor/src/components/editor-2d/floorplan-aligned-walls-move.tsx` (nouveau) monté sous la pastille de
  sélection multiple (`floorplan-group-action-menu.tsx`) : champ « Déplacer les murs » (cm), boutons − / +
  fléchés dans le sens de l'écran, Entrée = sens +.
- Textes `editor.alignedWalls.*` dans `i18n/fabrics-fr.json` et `en`/`fr` `messages.po`.

## 2026-12-05 — Un seul export PDF (M24 bis, U1, A1)

Fabrics garde un seul export PDF de plan, le sien (jsPDF, `src/features/export`) ; ADR 0007 et 0008.

- `editor/src/components/ui/sidebar/panels/settings-panel/index.tsx` : sous-section « Floor plan » de
  l'export retirée (boutons « Full floor plan » / « Structure only », `handleFloorplanExport`) et bloc
  « Send to Blender » retiré (bouton, lien vers l'extension, messages, `handleSendToBlender`), service externe
  sans ADR. Les exports de maquette (GLB, USDZ, STL, OBJ, IFC) et l'impression 3D (`PrintExportButton`)
  restent ; leurs boutons ne dépendent plus que de `activeModelExport` et `modelExport`.
- `editor/src/lib/floorplan/floorplan-export.tsx` : `exportFloorplanPdf` et tout ce qu'il était seul à
  utiliser (montage SVG caché, mise en page A4, pages de nomenclatures, `collectFloorplanGeometry`,
  `resolveExportLevels`…) retirés. Restent les aides partagées : `collectFloorplanSchedules`,
  `isFloorplanNodeInExportScope`, `resolveFloorplanExportViewState`, `resolveFloorplanExportRotationDeg`,
  `filterFloorplanExportOverlay`, `resolveFloorplanExportNodeGeometry`, `partitionFloorplanExportOverlay`,
  `isFloorplanExportAnnotationGeometry`.
- `editor/src/lib/floorplan/sheet-export.ts` : `exportSheetsToPdf`, `SheetPdfPage`, `SheetPdfWindow` et
  `POINTS_PER_INCH` retirés ; `collectSheetGeometry` (lu par `src/features/scene/view/levelPlanSymbols.ts`)
  et `resolveSheetRotationDeg` restent.
- Supprimés : `floorplan-pdfkit-document.ts`, `floorplan-pdfkit-renderer.ts` (+ test),
  `pdfkit-standard-fonts.d.ts`, `sheet-export.test.ts`, `pdf-fonts/GeistMono-*.ttf` et
  `LICENSE-GeistMono.txt` (les polices Liberation Sans restent : l'export PDF de Fabrics les lit),
  `editor/src/lib/send-to-app.ts` (+ test), `editor/src/store/use-send-to-app.ts`,
  `apps/editor/lib/floorplan-export-surface.test.ts`.
- `editor/src/index.tsx` : n'exporte plus `exportFloorplanPdf`, `exportSheetsToPdf`, `POINTS_PER_INCH`,
  `SheetPdfPage`, `SheetPdfWindow` (le type `FloorplanExportScope` reste).
- Tests adaptés : `floorplan-export.test.ts` (seuls les tests des aides gardées restent),
  `floorplan-plugin-install.test.tsx` (seul le test de l'aperçu reste).
- `editor/package.json` : dépendances `pdfkit`, `blob-stream`, `@types/pdfkit`, `@types/blob-stream`
  retirées. `bun.lock` reste à régénérer (`bun install --cwd packages/pascal`, sans `--frozen-lockfile`) :
  d'ici là, `npm run install:pascal` (gelé) refuse le manifeste modifié.
- Catalogues Lingui (`messages.po`) non nettoyés : les identifiants devenus inutiles sont sans effet.

## 2026-12-06 — M24 bis, U2a : une seule installation npm (ADR 0008, D1)

- Les paquets (`packages/*`, `apps/editor`, `tooling/typescript`) sont des workspaces npm de la racine :
  plus d'installation Bun séparée. `package.json` (ce dossier) : `patchedDependencies` retiré.
- Correctifs `iwer@2.3.0`, `three-bvh-csg@0.0.18`, `three@0.187.0` déplacés (`git mv`) vers `/patches`,
  appliqués après `npm install` par `scripts/apply-patches.mjs` (`git apply`).
- Versions de `bun.lock` reportées dans les `overrides` de la racine (`scripts/lock-versions-from-bun.mjs`).
- `scripts/i18n-codemod.ts`, `i18n-literals.ts` (+ test) : importent l'API du compilateur TypeScript 6
  (`@typescript/typescript6`), la racine installant une autre version majeure de `typescript`.
- `geometry-script` : `dist/sandbox.js` (worker du bac à sable) est construit par `scripts/build-sandbox.mjs`
  (esbuild) après `npm install` et avant `npm run build`, à la place de l'étape Bun du paquet.
- `@pascal-app/plugin-bones` : copié du dépôt GitHub (commit `5679260`) dans `plugins/plugin-bones`, devenu
  un workspace (début de C13). npm, contrairement à Bun, n'installait pas son dossier `data/` (champ
  `files`). `package.json` réduit (ni scripts ni devDependencies) ; `apps/editor` le demande en `0.1.0`.
- Racine : `ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai` (outils de traduction de `scripts/i18n.ts`) et
  `use-sync-external-store` (absent sous npm : les tests du viewer chargeaient un React d'un autre dossier)
  déclarés aux versions de `bun.lock`.
- `three-mesh-bvh` 0.9.18 déclaré à la racine : npm (sans peer dependencies) installait la 0.8.3 de drei, et
  les découpes de murs (`three-bvh-csg`) ne donnaient plus les mêmes octets que la référence.
- `@pascal-app/plugin-landscape` et `@pascal-app/plugin-bath-space` copiés eux aussi dans `plugins/` (C13).
  Leurs boutons d'export PDF (planting schedule, estimate, bathroom inventory, project plans) appelaient
  `exportSheetsToPdf` / `exportFloorplanPdf`, retirés en U1 (A1, un seul export PDF) : boutons, états et
  modules `estimate-pages.ts`, `planting-schedule-pages.ts`, `inventory-pages.ts` (+ test) retirés. Les
  exports CSV restent. (Avant U2a, Vite lisait un éditeur pré-construit qui masquait l'erreur.)
- Seul changement visible : les boutons PDF des greffons paysage et salle de bain (ci-dessus). Tests Fabrics
  et tests des paquets identiques à la référence.
