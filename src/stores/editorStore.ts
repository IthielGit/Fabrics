import * as Y from 'yjs'
import { create } from 'zustand'
import { setCommentAnchorResolver } from '../features/comments/commentAnchoring'
import { anchorOfElement } from '../features/scene/commentAnchors'
import { SceneBinding } from '../features/scene/sceneBinding'
import { withPlanSettings } from '../features/scene/sceneEdits'
import type { PlanScene } from '../features/scene/sceneTypes'
import type { DimensioningMode } from '../features/dimensioning/types'
import type { MetresVersion } from '../features/measurements/tables'
import { cloneElements, duplicateOffset } from '../features/documents/elements'
import { copyToClipboard, takePasteCopies } from '../features/documents/clipboard'
import { clampPageDimension } from '../features/documents/pageSize'
import { defaultPresets, type OpeningPreset } from '../features/openings/styles'
import { moveElementToSlot, sameOrder, stepElement } from '../features/documents/layers'
import {
  copyLevelWalls,
  elementsOfLevel,
  elementsOnLevel,
  insertLevelAbove,
  referenceLevels,
  isLevelIndependent,
  moveLevel as moveLevelInList,
  newTopLevel,
  nextLevelName,
  removeLevel as removeLevelFromList,
  updateLevel as updateLevelInList,
  validActiveLevelId,
  type LevelPatch,
} from '../features/documents/levels'
import {
  includeWallOpenings,
  reconcileOpenings,
  withWallOpeningIds,
} from '../features/documents/wallOpenings'
import { fr } from '../i18n/fr'
import type { Guide } from '../features/geometry/guides'
import type { Box } from '../features/geometry/box'
import { resizeBlock } from '../features/geometry/resizeBlock'
import { cutWallInDocument, splitWallInDocument, type CutWallProblem } from '../features/geometry/splitWall'
import { joinWallsInDocument, type JoinWallsProblem } from '../features/geometry/joinWalls'
import { moveWallSide } from '../features/geometry/moveWallSide'
import { stretchZone } from '../features/geometry/stretchZone'
import { translateElement } from '../features/geometry/transform'
import { removableIds } from '../features/documents/wallLock'
import { fitToScreen, type Point, type Size } from '../features/geometry/viewport'
import { planExportExtent } from '../features/export/bounds'
import { pxPerUnit } from '../features/units/scale'
import type { CanvasElement, FabricsDocument, PlanSettings, Project, RoofShape } from '../types/document'

export type EditorTool =
  | 'select'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'text'
  | 'wall'
  | 'room'
  | 'platform'
  | 'roof'
  | 'stair'
  | 'chimney'
  | 'dimension'
  | 'axis'
  | 'section'
  | 'stretch'
  | 'cut'
  | 'furniture'
  | 'door'
  | 'window'
  | 'calibrate'
  /** Poser un commentaire (M16) ; avec un compte connecté seulement. */
  | 'comment'

/** Outils qui n'existent que dans un projet de type Plan. */
export const PLAN_TOOLS: readonly EditorTool[] = [
  'wall',
  'room',
  'platform',
  'roof',
  'stair',
  'chimney',
  'dimension',
  'axis',
  'section',
  'stretch',
  'cut',
  'furniture',
  'door',
  'window',
  'calibrate',
]

export function isPlanTool(tool: EditorTool): boolean {
  return PLAN_TOOLS.includes(tool)
}
export type WallMode = 'polyline' | 'straight'
export type RoomMode = 'polygon' | 'rectangle'
export type PlatformMode = 'polygon' | 'rectangle'
/** Tracé d'un toit plat ; un toit en pente se trace toujours en rectangle. */
export type RoofMode = 'polygon' | 'rectangle'
export type StairShapeChoice = 'straight' | 'l' | 'u'
export type SidePanelTab =
  | 'properties'
  | 'library'
  | 'levels'
  | 'layers'
  | 'measurements'
  | 'history'
  | 'comments'
export type SaveStatus = 'saved' | 'saving' | 'error'

export const HISTORY_LIMIT = 100
/** Des appuis rapprochés sur les flèches comptent pour un seul état d'historique. */
export const NUDGE_MERGE_MS = 600

interface History {
  past: FabricsDocument[]
  future: FabricsDocument[]
}

/** Zone à surligner sur le plan (voir `surfaceHighlight`). */
export interface SurfaceHighlight {
  levelId: string
  /** Contour puis trous, points absolus (mm). */
  rings: Point[][]
  /** Éléments du document au moment du clic : la zone disparaît dès qu'ils changent. */
  elements: readonly CanvasElement[]
}

interface EditorState {
  project: Project | null
  selectedIds: string[]
  activeTool: EditorTool
  /** Objet de la bibliothèque en cours de pose (outil `furniture`) ; état d'interface, hors historique. */
  furnitureSymbolId: string | null
  /** Onglet ouvert du panneau de droite ; état d'interface. */
  sidePanelTab: SidePanelTab
  /** Tiroir des panneaux ouvert sur petit écran (sans effet sur grand écran) ; état d'interface. */
  sidePanelOpen: boolean
  /** Mode de l'outil Mur : tracé en polyligne ou mur droit (2 clics) ; état d'interface. */
  wallMode: WallMode
  /** Mode de l'outil Pièce : polygone libre ou rectangle (2 clics) ; état d'interface. */
  roomMode: RoomMode
  /** Forme de l'escalier posé par l'outil Escalier ; état d'interface. */
  stairShape: StairShapeChoice
  /** Mode de l'outil Plateforme : polygone libre ou rectangle (2 clics) ; état d'interface. */
  platformMode: PlatformMode
  /** Mode Rectangle : crée aussi un mur fermé autour de la pièce. */
  roomWithWalls: boolean
  /** Forme et tracé de la prochaine toiture (outil Toiture) ; état d'interface. */
  roofShape: RoofShape
  roofMode: RoofMode
  setRoofShape: (shape: RoofShape) => void
  setRoofMode: (mode: RoofMode) => void
  /** Style et taille posés par les outils Porte et Fenêtre ; état d'interface, hors historique. */
  openingPresets: Record<'door' | 'window', OpeningPreset>
  setOpeningPreset: (kind: 'door' | 'window', preset: OpeningPreset) => void
  /** Texte en cours d'édition dans la zone de saisie superposée (état d'interface, pas du document). */
  editingTextId: string | null
  /** Niveau affiché et modifiable (plans uniquement) ; état d'interface, hors historique. */
  activeLevelId: string | null
  /** Affiche le niveau du dessous en transparence (calque de référence). */
  showLowerLevel: boolean
  /** Affiche aussi le niveau du dessus en transparence (désactivé par défaut ; état d'interface, hors historique). */
  showUpperLevel: boolean
  /** Cotes automatiques du plan (M10 ter lot B) : aucune, Client ou Exécution ; état d'interface, hors historique. */
  dimensioningMode: DimensioningMode
  /** Version des métrés affichée dans le panneau ; la fenêtre Exporter s'ouvre dessus (état d'interface, hors historique). */
  metresVersion: MetresVersion
  /**
   * Zone surlignée sur le plan après un clic sur un avertissement des métrés (surface non couverte,
   * débord). État d'interface ; affichée tant que les éléments du document n'ont pas changé.
   */
  surfaceHighlight: SurfaceHighlight | null
  /** Message affiché à l'utilisateur (par exemple un fichier refusé). */
  notice: string | null
  /** Nature du message : confirmation, information ou échec (couleur et annonce différentes). */
  noticeTone: 'success' | 'info' | 'error'
  /** Guides d'alignement affichés pendant un déplacement (état d'interface, pas du document). */
  guides: Guide[]
  zoom: number
  stagePosition: { x: number; y: number }
  /** Taille de la zone d'affichage du canevas (px), renseignée par le composant Stage. */
  viewportSize: Size
  history: History
  /** Projet Plan (M18, ADR 0005) : annuler / rétablir possibles dans l'historique de la scène. */
  sceneHistory: { canUndo: boolean; canRedo: boolean }
  /** Vrai pendant un geste en direct (entre `beginLiveEdit` et `endLiveEdit`). */
  liveEditing: boolean
  saveStatus: SaveStatus
  /** Augmente à chaque modification du document (sert à déclencher la sauvegarde). */
  revision: number
  /** Valeur de `revision` quand la dernière modification venait d'une autre personne (M14, lot F) ; 0 sinon. */
  remoteRevision: number

  loadProject: (project: Project) => void
  closeProject: () => void
  /**
   * M14 : affiche un document venu de la collaboration (autre personne, annuler / rétablir
   * partagé) sans toucher à l'historique local. La sélection ne garde que les éléments existants.
   */
  /** `fromPeer` : le changement vient d'une autre connexion (c'est alors à l'enregistreur désigné de le sauvegarder). */
  applyRemoteDocument: (document: FabricsDocument, fromPeer?: boolean) => void
  setTool: (tool: EditorTool) => void
  /** Choisit un objet de la bibliothèque et active l'outil de pose (sans effet dans un visuel). */
  startPlacingFurniture: (symbolId: string) => void
  setSidePanelTab: (tab: SidePanelTab) => void
  setSidePanelOpen: (open: boolean) => void
  setWallMode: (mode: WallMode) => void
  setRoomMode: (mode: RoomMode) => void
  setPlatformMode: (mode: PlatformMode) => void
  setStairShape: (shape: StairShapeChoice) => void
  setRoomWithWalls: (withWalls: boolean) => void
  setNotice: (notice: string | null, tone?: 'success' | 'info' | 'error') => void
  /** Remplace tout le document (restauration d'une version, M15) : une modification annulable ; sélection vidée. */
  replaceDocument: (document: FabricsDocument) => void
  setGuides: (guides: Guide[]) => void
  startEditingText: (id: string) => void
  stopEditingText: () => void
  /** Valide le texte saisi : un seul état d'historique ; un texte vidé supprime l'élément. */
  commitTextEdit: (id: string, text: string) => void
  setSelection: (ids: string[]) => void
  setView: (view: { zoom: number; stagePosition: { x: number; y: number } }) => void
  setViewportSize: (size: Size) => void
  /** Ajuste le zoom et la position pour voir toute la page. */
  fitView: () => void
  /** À l'ouverture d'un plan : cadre le dessin (et non la page entière) ; sans dessin, cadre la page. */
  fitContent: () => void
  setSaveStatus: (status: SaveStatus) => void
  renameProject: (name: string) => void

  /** Change de niveau : la sélection est vidée (on ne sélectionne que sur le niveau actif). */
  setActiveLevel: (id: string) => void
  setShowLowerLevel: (show: boolean) => void
  setShowUpperLevel: (show: boolean) => void
  setDimensioningMode: (mode: DimensioningMode) => void
  setMetresVersion: (version: MetresVersion) => void
  setSurfaceHighlight: (highlight: SurfaceHighlight | null) => void
  /** Ajoute un niveau au sommet du bâtiment et l'affiche. */
  addLevel: () => void
  /** Copie un niveau (ses murs et leurs ouvertures) juste au-dessus de lui et l'affiche. */
  duplicateLevel: (id: string) => void
  updateLevel: (id: string, patch: LevelPatch) => void
  moveLevel: (id: string, direction: 'up' | 'down') => void
  /** Supprime un niveau et ses éléments (le dernier niveau ne se supprime pas). */
  removeLevel: (id: string) => void

  addElement: (element: CanvasElement) => void
  /** Ajoute plusieurs éléments d'un coup (un ensemble de la bibliothèque) : un seul état d'historique, ils deviennent la sélection. */
  addElements: (elements: CanvasElement[]) => void
  /** Pose des éléments sous tous les autres (fond DXF importé), sans les sélectionner : un seul état d'historique. */
  addBackgroundElements: (elements: CanvasElement[]) => void
  /** Remplace des éléments (par identifiant) : un seul état d'historique par appel. */
  replaceElements: (elements: CanvasElement[]) => void
  updateElements: (ids: string[], updater: (element: CanvasElement) => CanvasElement) => void
  /**
   * Redimensionne la sélection comme un bloc (pièce + murs + ouvertures + meubles) à `width × depth`
   * mm : un seul pas d'historique. Renvoie le nombre d'ouvertures retirées, ou `null` si rien n'a
   * été fait (sélection sans mur ni pièce, taille invalide).
   */
  resizeSelectionBlock: (width: number, depth: number) => number | null
  /**
   * Étire la zone `zone` de `delta` mm (outil Étirer, voir `stretchZone`) sur le niveau actif, en un
   * seul pas d'historique. Renvoie le nombre d'ouvertures retirées (elles ne tenaient plus sur leur
   * mur raccourci), ou `null` si rien n'a changé.
   */
  stretchZoneBy: (zone: Box, delta: { x: number; y: number }) => number | null
  /**
   * Sépare un mur à plusieurs côtés en un mur par côté (voir `splitWallInDocument`) : un seul pas
   * d'historique, les nouveaux murs deviennent la sélection. `null` si rien à séparer.
   */
  splitWall: (id: string) => { count: number; removedOpenings: number } | null
  /**
   * Coupe un mur en deux à `offset` mm du début de son côté `segmentIndex` (outil « Couper », voir
   * `cutWallInDocument`) : un seul pas d'historique, les deux morceaux deviennent la sélection.
   * Renvoie le problème qui empêche la coupe sinon.
   */
  cutWall: (
    id: string,
    segmentIndex: number,
    offset: number,
  ) => { ok: true } | { ok: false; problem: CutWallProblem }
  /**
   * Joint des murs bout à bout en un seul (voir `joinWallsInDocument`) : un seul pas d'historique,
   * le mur obtenu devient la sélection. Renvoie le problème qui l'empêche sinon.
   */
  joinWalls: (
    ids: string[],
  ) => { ok: true; removedOpenings: number } | { ok: false; problem: JoinWallsProblem }
  /**
   * Pendant un geste en direct (`beginLiveEdit`) : glisse un seul côté de mur de `distance` mm
   * perpendiculairement, à partir de l'état du début du geste (voir `moveWallSide`). Renvoie ce qui
   * a été fait (`blocked` : un mur aligné ou en biais l'empêche ; `removedOpenings` : ouvertures
   * qui ne tiennent plus), ou `null` s'il n'y a pas de geste ou de mur.
   */
  liveMoveWallSide: (
    wallId: string,
    sideIndex: number,
    distance: number,
  ) => { blocked: boolean; removedOpenings: number; distance: number } | null
  /** Supprime `ids` (et les ouvertures de leurs murs), sauf les murs verrouillés : renvoie leur nombre. */
  removeElements: (ids: string[]) => number
  duplicateElements: (ids: string[]) => void
  /**
   * Geste en direct (par exemple glisser un sommet) : `beginLiveEdit` mémorise l'état de départ,
   * `liveReplaceElements` met à jour le document à chaque mouvement sans toucher à l'historique,
   * `endLiveEdit` empile l'état de départ une seule fois (annuler revient avant le geste).
   */
  beginLiveEdit: () => void
  liveReplaceElements: (elements: CanvasElement[]) => void
  endLiveEdit: () => void
  /** Modifie les réglages du plan (échelle, grille, murs par défaut) ; sans effet dans un visuel. */
  updatePlanSettings: (patch: Partial<PlanSettings>) => void
  /** Change la taille de la page (dans les limites de l'unité) ; les éléments ne bougent pas. */
  setPageSize: (width: number, height: number) => void
  /** Sélectionne tout ce qui est visible et déverrouillé. */
  selectAll: () => void
  copySelection: () => void
  pasteClipboard: () => void
  /** Déplace la sélection (éléments verrouillés exclus) ; les appuis rapprochés sont fusionnés. */
  nudgeSelection: (dx: number, dy: number, now?: number) => void
  /** Déplace un élément à un emplacement de la liste des calques (voir `moveElementToSlot`). */
  reorderElement: (id: string, slot: number) => void
  /** Monte ou descend un élément d'un cran dans l'ordre d'affichage. */
  stepElementOrder: (id: string, direction: 'up' | 'down') => void
  undo: () => void
  redo: () => void
}

const EMPTY_HISTORY: History = { past: [], future: [] }
const NO_ELEMENTS: readonly CanvasElement[] = []

// Dernier résultat de `selectActiveElements` : même tableau tant que ni le document ni le niveau
// ne changent (un sélecteur Zustand doit renvoyer une valeur stable).
let activeCache: {
  elements: readonly CanvasElement[]
  levelId: string
  result: readonly CanvasElement[]
} | null = null

/**
 * Éléments du niveau actif (et ceux communs à tous les niveaux). Pour un visuel, tous les éléments.
 * C'est ce que l'utilisateur voit, sélectionne et modifie : outils, calques, aimantation.
 */
export function selectActiveElements(state: {
  project: Project | null
  activeLevelId: string | null
}): readonly CanvasElement[] {
  const elements = state.project?.document.elements
  if (!elements) return NO_ELEMENTS
  const levelId = state.activeLevelId
  if (levelId === null) return elements
  if (activeCache?.elements === elements && activeCache.levelId === levelId) {
    return activeCache.result
  }
  const result = elementsOnLevel(elements, levelId)
  activeCache = { elements, levelId, result }
  return result
}

let snapCache: {
  active: readonly CanvasElement[]
  elements: readonly CanvasElement[]
  referenceKey: string
  result: readonly CanvasElement[]
} | null = null

/**
 * Éléments qui attirent le tracé et les déplacements : ceux du niveau actif, plus ceux du niveau
 * du dessous et du niveau du dessus quand ils sont affichés en transparence (pour aligner un étage
 * sur celui d'en dessous ou d'au-dessus). Même référence tant que rien ne change (les calculs
 * d'aimantation sont mis en cache dessus).
 */
export function selectSnapElements(state: {
  project: Project | null
  activeLevelId: string | null
  showLowerLevel: boolean
  showUpperLevel: boolean
}): readonly CanvasElement[] {
  const active = selectActiveElements(state)
  const document = state.project?.document
  const references = referenceLevels(
    document?.levels,
    state.activeLevelId,
    state.showLowerLevel,
    state.showUpperLevel,
  )
  if (references.length === 0 || !document) return active
  const referenceKey = references.map((level) => level.id).join('|')
  if (
    snapCache?.active === active &&
    snapCache.elements === document.elements &&
    snapCache.referenceKey === referenceKey
  ) {
    return snapCache.result
  }
  const result = [
    ...active,
    ...references.flatMap((level) => elementsOfLevel(document.elements, level.id)),
  ]
  snapCache = { active, elements: document.elements, referenceKey, result }
  return result
}

// Document au début d'un geste en direct (voir `beginLiveEdit`).
let liveBase: FabricsDocument | null = null

/** Annuler / rétablir d'une session de collaboration (M14, D70) : remplace l'historique local. */
export interface CollabHistory {
  undo: () => void
  redo: () => void
}

let collabHistory: CollabHistory | null = null

/** Branche (ou débranche, avec `null`) l'annulation limitée à ses propres modifications. */
export function setCollabHistory(history: CollabHistory | null): void {
  collabHistory = history
  // L'historique local ne sert plus pendant la collaboration (et ne doit pas revenir après).
  if (useEditorStore.getState().history !== EMPTY_HISTORY) useEditorStore.setState({ history: EMPTY_HISTORY })
}

/**
 * Scène Pascal du projet Plan ouvert (M18, lot C ; ADR 0004, 0005). Elle est le document : l'éditeur
 * affiche sa vue calculée, chaque modification lui est envoyée, et son historique (`Y.UndoManager`)
 * remplace l'historique local. `null` pour un projet Visuel.
 */
let planBinding: SceneBinding | null = null
/** Le prochain envoi à la scène prolonge le geste précédent (appuis rapides sur les flèches). */
let mergeNextSceneStep = false

/** Liaison de la scène du projet Plan ouvert (tests, collaboration). */
export function getPlanBinding(): SceneBinding | null {
  return planBinding
}

/** Rouvre la scène locale du projet ouvert (réglée par le store). */
let reopenLocalPlanBinding: (() => void) | null = null

/**
 * Collaboration (M18, lot E) : la scène du projet Plan ouvert devient celle de la salle partagée
 * (`binding`, déjà démarrée), avec son historique ; `null` : retour à une scène locale (fin de la
 * collaboration). Un seul historique à la fois (ADR 0005).
 */
export function setSharedPlanBinding(binding: SceneBinding | null): void {
  if (binding) {
    if (planBinding && planBinding !== binding) planBinding.destroy()
    planBinding = binding
  } else {
    reopenLocalPlanBinding?.()
  }
}

/**
 * Scène modifiée dans l'éditeur de Pascal (M19 A2) : écrite dans la scène du projet ouvert (locale ou
 * partagée en collaboration). L'enregistrement, les métrés, les commentaires et les versions suivent.
 */
export function pushPascalScene(scene: PlanScene): void {
  planBinding?.pushScene(scene)
}

/**
 * Modification d'un projet Plan écrite directement dans sa scène (M24 bis, U5a ; D88) : une étape
 * d'annulation ; la lecture du plan (métrés, cotes, exports) suit. Sans effet hors projet Plan.
 */
export function editPlanScene(edit: (scene: PlanScene) => PlanScene): void {
  const scene = planBinding?.getScene()
  if (!scene) return
  const next = edit(scene)
  if (next !== scene) planBinding?.pushScene(next)
}

/** Nombre d'étapes qu'« annuler » peut défaire : historique de la scène (Plan) ou local (Visuel). */
export function undoDepth(): number {
  return planBinding ? planBinding.undoDepth() : useEditorStore.getState().history.past.length
}

// Dernier déplacement par les flèches (pour fusionner les appuis rapprochés).
let lastNudge: { key: string; at: number; revision: number } | null = null

export const useEditorStore = create<EditorState>()((set, get) => {
  /** Applique une modification du document en empilant l'ancien état dans l'historique. */
  function commit(
    change: (document: FabricsDocument) => FabricsDocument,
    selectedIds?: string[],
    extra?: Partial<EditorState>,
    /** Faux quand la modification place elle-même les ouvertures (redimensionnement en bloc). */
    reconcile = true,
  ) {
    const { project, history, revision } = get()
    if (!project) return
    const changed = change(project.document)
    if (changed === project.document) return
    // Les ouvertures suivent leur mur quand sa forme change (sommet déplacé, ajouté, retiré).
    const elements = reconcile
      ? reconcileOpenings(project.document.elements, changed.elements)
      : changed.elements
    const next = elements === changed.elements ? changed : { ...changed, elements: [...elements] }
    set({
      project: { ...project, document: next },
      history: planBinding
        ? EMPTY_HISTORY
        : { past: [...history.past, project.document].slice(-HISTORY_LIMIT), future: [] },
      revision: revision + 1,
      // Le niveau actif doit toujours exister (par exemple après la suppression d'un niveau).
      activeLevelId: validActiveLevelId(next.levels, get().activeLevelId),
      ...(selectedIds ? { selectedIds } : {}),
      ...extra,
    })
  }

  /** Restaure un document de l'historique ; la sélection ne garde que les éléments existants. */
  function restore(document: FabricsDocument, history: History) {
    const { project, selectedIds, revision } = get()
    if (!project) return
    const existing = new Set(document.elements.map((el) => el.id))
    set({
      project: { ...project, document },
      history,
      selectedIds: selectedIds.filter((id) => existing.has(id)),
      // Annuler l'ajout d'un niveau ne doit pas laisser un niveau actif qui n'existe plus.
      activeLevelId: validActiveLevelId(document.levels, get().activeLevelId),
      revision: revision + 1,
    })
  }

  /** Projet Plan : ouvre sa scène (Y.Doc local tant que personne d'autre n'est connecté). */
  function openPlanBinding() {
    planBinding?.destroy()
    planBinding = null
    // Commentaires d'un plan : ancrés sur les nœuds de sa scène (M18, lot E, point 5 A).
    setCommentAnchorResolver(
      get().project?.kind === 'plan' ? (elementId) => anchorOfElement(get().project?.scene, elementId) : null,
    )
    if (get().project?.kind !== 'plan') return
    const binding = new SceneBinding(new Y.Doc(), {
      getDocument: () => get().project?.document ?? null,
      isLiveEditing: () => get().liveEditing,
      applyRemoteDocument: (document, fromPeer) => get().applyRemoteDocument(document, fromPeer),
      getScene: () => get().project?.scene ?? null,
      onSceneChanged: (scene) => {
        const project = get().project
        if (project && project.scene !== scene) set({ project: { ...project, scene } })
      },
      onHistoryChange: (canUndo, canRedo) => set({ sceneHistory: { canUndo, canRedo } }),
    })
    planBinding = binding
    binding.start()
  }
  reopenLocalPlanBinding = openPlanBinding

  return {
    project: null,
    selectedIds: [],
    activeTool: 'select',
    furnitureSymbolId: null,
    sidePanelTab: 'properties',
    sidePanelOpen: false,
    wallMode: 'polyline',
    roomMode: 'polygon',
    platformMode: 'polygon',
    stairShape: 'straight',
    roomWithWalls: false,
    roofShape: 'gable',
    roofMode: 'rectangle',
    openingPresets: defaultPresets(),
    editingTextId: null,
    activeLevelId: null,
    showLowerLevel: true,
    showUpperLevel: false,
    dimensioningMode: 'none',
    metresVersion: 'execution',
    surfaceHighlight: null,
    notice: null,
    noticeTone: 'info',
    guides: [],
    zoom: 1,
    stagePosition: { x: 0, y: 0 },
    viewportSize: { width: 0, height: 0 },
    history: EMPTY_HISTORY,
    sceneHistory: { canUndo: false, canRedo: false },
    liveEditing: false,
    saveStatus: 'saved',
    revision: 0,
    remoteRevision: 0,

    loadProject: (project) => {
      lastNudge = null
      liveBase = null
      set({
        project,
        selectedIds: [],
        activeTool: 'select',
        furnitureSymbolId: null,
        editingTextId: null,
        // On ouvre un plan sur son niveau le plus bas (le rez-de-chaussée).
        activeLevelId: validActiveLevelId(project.document.levels, null),
        surfaceHighlight: null,
        notice: null,
        zoom: 1,
        stagePosition: { x: 0, y: 0 },
        history: EMPTY_HISTORY,
        liveEditing: false,
        saveStatus: 'saved',
        revision: 0,
        remoteRevision: 0,
      })
      openPlanBinding()
    },

    closeProject: () => {
      planBinding?.destroy()
      planBinding = null
      setCommentAnchorResolver(null)
      liveBase = null
      set({
        project: null,
        selectedIds: [],
        editingTextId: null,
        activeLevelId: null,
        history: EMPTY_HISTORY,
        liveEditing: false,
        revision: 0,
        remoteRevision: 0,
      })
    },

    applyRemoteDocument: (document, fromPeer = false) => {
      const { project, selectedIds, editingTextId, revision } = get()
      if (!project || project.document === document) return
      const existing = new Set(document.elements.map((el) => el.id))
      set({
        project: { ...project, document },
        selectedIds: selectedIds.filter((id) => existing.has(id)),
        editingTextId: editingTextId !== null && existing.has(editingTextId) ? editingTextId : null,
        activeLevelId: validActiveLevelId(document.levels, get().activeLevelId),
        revision: revision + 1,
        remoteRevision: fromPeer ? revision + 1 : 0,
      })
    },

    setTool: (activeTool) => {
      // Mur, pièce, cote et calibrage n'existent pas dans un visuel.
      if (isPlanTool(activeTool) && get().project?.kind !== 'plan') return
      // Les guides d'un outil (aperçu de pose, tracé) ne restent pas à l'écran après lui.
      set({ activeTool, guides: [] })
    },
    startPlacingFurniture: (symbolId) => {
      if (get().project?.kind !== 'plan') return
      set({ activeTool: 'furniture', furnitureSymbolId: symbolId })
    },
    setSidePanelTab: (sidePanelTab) => set({ sidePanelTab }),
    setSidePanelOpen: (sidePanelOpen) => set({ sidePanelOpen }),
    setWallMode: (wallMode) => set({ wallMode }),
    setRoomMode: (roomMode) => set({ roomMode }),
    setPlatformMode: (platformMode) => set({ platformMode }),
    setStairShape: (stairShape) => set({ stairShape }),
    setRoofShape: (roofShape) => set({ roofShape }),
    setRoofMode: (roofMode) => set({ roofMode }),
    setOpeningPreset: (kind, preset) =>
      set((state) => ({ openingPresets: { ...state.openingPresets, [kind]: preset } })),
    setRoomWithWalls: (roomWithWalls) => set({ roomWithWalls }),
    setNotice: (notice, tone = 'info') => set({ notice, noticeTone: tone }),
    // La version est déjà cohérente : pas de recalage des ouvertures sur leurs murs.
    replaceDocument: (document) => commit(() => document, [], { editingTextId: null }, false),
    setGuides: (guides) => set({ guides }),
    startEditingText: (id) => set({ editingTextId: id, selectedIds: [id], activeTool: 'select' }),
    stopEditingText: () => set({ editingTextId: null }),

    commitTextEdit: (id, text) => {
      const { project } = get()
      set({ editingTextId: null })
      const element = project?.document.elements.find((el) => el.id === id)
      if (!element || element.type !== 'text') return
      if (text.trim() === '') {
        get().removeElements([id])
        return
      }
      if (text === element.text) return // rien n'a changé : pas d'état d'historique inutile
      get().updateElements([id], (el) => (el.type === 'text' ? { ...el, text } : el))
    },
    setSelection: (selectedIds) => set({ selectedIds }),
    setView: ({ zoom, stagePosition }) => set({ zoom, stagePosition }),
    setViewportSize: (viewportSize) => set({ viewportSize }),

    fitView: () => {
      const { project, viewportSize } = get()
      if (!project || viewportSize.width === 0 || viewportSize.height === 0) return
      const view = fitToScreen(
        project.document.page,
        viewportSize,
        pxPerUnit(project.document.unit),
      )
      set({ zoom: view.zoom, stagePosition: { x: view.x, y: view.y } })
    },
    fitContent: () => {
      const { project, viewportSize } = get()
      if (!project || viewportSize.width === 0 || viewportSize.height === 0) return
      const extent = project.kind === 'plan' ? planExportExtent(project.document.elements) : null
      if (!extent || extent.width <= 0 || extent.height <= 0) {
        get().fitView()
        return
      }
      const perUnit = pxPerUnit(project.document.unit)
      // La barre d'outils (à gauche) et les sélecteurs (en haut) recouvrent le plan : on cadre le reste.
      const insetLeft = viewportSize.width >= 640 ? 190 : 90
      const insetTop = 64
      const view = fitToScreen(
        { width: extent.width, height: extent.height },
        { width: viewportSize.width - insetLeft, height: viewportSize.height - insetTop },
        perUnit,
      )
      const scale = view.zoom * perUnit
      set({
        zoom: view.zoom,
        stagePosition: {
          x: view.x + insetLeft - extent.x * scale,
          y: view.y + insetTop - extent.y * scale,
        },
      })
    },
    setSaveStatus: (saveStatus) => set({ saveStatus }),

    // Le nom n'est pas dans le document : pas d'historique, mais il faut sauvegarder.
    renameProject: (name) => {
      const { project, revision } = get()
      if (!project || project.name === name) return
      set({ project: { ...project, name }, revision: revision + 1 })
    },

    setActiveLevel: (id) => {
      const { project, activeLevelId } = get()
      if (!project?.document.levels?.some((level) => level.id === id) || id === activeLevelId) return
      lastNudge = null
      set({ activeLevelId: id, selectedIds: [], editingTextId: null, guides: [] })
    },

    setShowLowerLevel: (showLowerLevel) => set({ showLowerLevel }),
    setShowUpperLevel: (showUpperLevel) => set({ showUpperLevel }),
    setDimensioningMode: (dimensioningMode) => set({ dimensioningMode }),
    setMetresVersion: (metresVersion) => set({ metresVersion }),
    setSurfaceHighlight: (surfaceHighlight) => set({ surfaceHighlight }),

    addLevel: () => {
      const levels = get().project?.document.levels
      if (!levels) return
      const level = newTopLevel(levels, nextLevelName(levels, fr.levels.floorName))
      commit((doc) => ({ ...doc, levels: [...levels, level] }), [], {
        activeLevelId: level.id,
        editingTextId: null,
      })
    },

    duplicateLevel: (id) => {
      const levels = get().project?.document.levels
      const source = levels?.find((level) => level.id === id)
      if (!levels || !source) return
      const copy = {
        ...newTopLevel(levels, nextLevelName(levels, fr.levels.floorName)),
        height: source.height,
        slabThickness: source.slabThickness,
      }
      commit(
        (doc) => ({
          ...doc,
          levels: insertLevelAbove(levels, id, copy),
          elements: [...doc.elements, ...copyLevelWalls(doc.elements, id, copy.id)],
        }),
        [],
        { activeLevelId: copy.id, editingTextId: null },
      )
    },

    updateLevel: (id, patch) =>
      commit((doc) => {
        if (!doc.levels) return doc
        const levels = updateLevelInList(doc.levels, id, patch)
        return levels === doc.levels ? doc : { ...doc, levels: [...levels] }
      }),

    moveLevel: (id, direction) =>
      commit((doc) => {
        if (!doc.levels) return doc
        const levels = moveLevelInList(doc.levels, id, direction)
        return levels === doc.levels ? doc : { ...doc, levels: [...levels] }
      }),

    removeLevel: (id) => {
      const { project, activeLevelId } = get()
      const levels = project?.document.levels
      if (!levels || levels.length <= 1) return
      const index = levels.findIndex((level) => level.id === id)
      if (index === -1) return
      // Le niveau affiché après la suppression : celui du dessous, sinon celui du dessus.
      const fallback = (levels[index - 1] ?? levels[index + 1]).id
      commit(
        (doc) => ({
          ...doc,
          levels: [...removeLevelFromList(levels, id)],
          elements: doc.elements.filter((el) => el.levelId !== id),
        }),
        [],
        { activeLevelId: activeLevelId === id ? fallback : activeLevelId, editingTextId: null },
      )
    },

    addElement: (element) => {
      // Un élément créé appartient au niveau actif (sauf s'il a déjà un niveau, ou s'il est commun
      // à tous les niveaux comme un axe).
      const { activeLevelId } = get()
      const placed =
        activeLevelId !== null && element.levelId === undefined && !isLevelIndependent(element)
          ? { ...element, levelId: activeLevelId }
          : element
      commit((doc) => ({ ...doc, elements: [...doc.elements, placed] }), [placed.id])
    },

    addElements: (elements) => {
      if (elements.length === 0) return
      const { activeLevelId } = get()
      const placed = elements.map((element) =>
        activeLevelId !== null && element.levelId === undefined && !isLevelIndependent(element)
          ? { ...element, levelId: activeLevelId }
          : element,
      )
      commit((doc) => ({ ...doc, elements: [...doc.elements, ...placed] }), placed.map((el) => el.id))
    },

    addBackgroundElements: (elements) => {
      if (elements.length === 0) return
      commit((doc) => ({ ...doc, elements: [...elements, ...doc.elements] }), [])
    },

    replaceElements: (elements) => {
      const byId = new Map(elements.map((el) => [el.id, el]))
      commit((doc) => ({
        ...doc,
        elements: doc.elements.map((el) => byId.get(el.id) ?? el),
      }))
    },

    updateElements: (ids, updater) => {
      const target = new Set(ids)
      commit((doc) => ({
        ...doc,
        elements: doc.elements.map((el) => (target.has(el.id) ? updater(el) : el)),
      }))
    },

    resizeSelectionBlock: (width, depth) => {
      const { project, selectedIds } = get()
      if (!project) return null
      const all = project.document.elements
      const selection = all.filter((el) => selectedIds.includes(el.id))
      const result = resizeBlock(selection, all, { width, depth })
      if (!result) return null
      commit((doc) => ({ ...doc, elements: replaceElements(doc.elements, result) }), undefined, undefined, false)
      return result.removedIds.length
    },

    stretchZoneBy: (zone, delta) => {
      const { project } = get()
      if (!project) return null
      const level = selectActiveElements(get())
      const result = stretchZone(level, zone, delta)
      if (!result) return null
      commit((doc) => ({ ...doc, elements: replaceElements(doc.elements, result) }), undefined, undefined, false)
      return result.removedIds.length
    },

    splitWall: (id) => {
      const { project } = get()
      if (!project) return null
      const result = splitWallInDocument(project.document.elements, id)
      if (!result) return null
      // Les ouvertures sont déjà replacées sur le mur de leur côté : pas de réajustement.
      commit((doc) => ({ ...doc, elements: result.elements }), result.wallIds, undefined, false)
      return { count: result.wallIds.length, removedOpenings: result.removedOpenings }
    },

    cutWall: (id, segmentIndex, offset) => {
      const { project } = get()
      if (!project) return { ok: false, problem: 'too-close' }
      const result = cutWallInDocument(project.document.elements, id, segmentIndex, offset)
      if (!result.ok) return result
      // Les ouvertures sont déjà replacées sur le bon morceau : pas de réajustement.
      commit((doc) => ({ ...doc, elements: result.elements }), result.wallIds, undefined, false)
      return { ok: true }
    },

    joinWalls: (ids) => {
      const { project } = get()
      if (!project) return { ok: false, problem: 'few' }
      const result = joinWallsInDocument(project.document.elements, ids)
      if (!result.ok) return result
      // Les ouvertures sont déjà replacées sur le nouveau mur : pas de réajustement.
      commit((doc) => ({ ...doc, elements: result.elements }), [result.wallId], undefined, false)
      return { ok: true, removedOpenings: result.removedOpenings }
    },

    liveMoveWallSide: (wallId, sideIndex, distance) => {
      const { project, revision, activeLevelId } = get()
      const base = liveBase
      if (!project || !base) return null
      const level = activeLevelId === null ? base.elements : elementsOnLevel(base.elements, activeLevelId)
      const move = moveWallSide(level, wallId, sideIndex, distance)
      if (!move) return null
      const elements = move.result ? replaceElements(base.elements, move.result) : base.elements
      set({
        project: { ...project, document: { ...project.document, elements } },
        revision: revision + 1,
      })
      return {
        blocked: move.blocked,
        removedOpenings: new Set(move.result?.removedIds).size,
        distance: move.delta.x + move.delta.y,
      }
    },

    removeElements: (requested) => {
      const all = get().project?.document.elements ?? []
      // Un mur verrouillé ne se supprime pas (ni ses ouvertures).
      const { ids, lockedWalls } = removableIds(all, requested)
      if (ids.length === 0) return lockedWalls
      // Supprimer un mur supprime aussi ses ouvertures.
      const target = withWallOpeningIds(all, ids)
      commit(
        (doc) => {
          const elements = doc.elements.filter((el) => !target.has(el.id))
          return elements.length === doc.elements.length ? doc : { ...doc, elements }
        },
        get().selectedIds.filter((id) => !target.has(id)),
      )
      return lockedWalls
    },

    duplicateElements: (ids) => {
      const { project } = get()
      if (!project) return
      const target = new Set(ids)
      const selected = project.document.elements.filter((el) => target.has(el.id))
      // Dupliquer un mur emmène ses ouvertures.
      const sources = includeWallOpenings(project.document.elements, selected)
      if (sources.length === 0) return
      const copies = cloneElements(sources, duplicateOffset(project.document.unit))
      if (copies.length === 0) return // par exemple une ouverture seule : elle ne se duplique pas sans son mur
      commit(
        (doc) => ({ ...doc, elements: [...doc.elements, ...copies] }),
        copies.map((el) => el.id),
      )
    },

    beginLiveEdit: () => {
      liveBase = get().project?.document ?? null
      if (liveBase) set({ liveEditing: true })
    },

    liveReplaceElements: (elements) => {
      const { project, revision } = get()
      if (!project) return
      const byId = new Map(elements.map((el) => [el.id, el]))
      let from: readonly CanvasElement[] = project.document.elements
      let replaced = project.document.elements.map((el) => byId.get(el.id) ?? el)
      if (liveBase && elements.some((el) => el.type === 'wall')) {
        // Un mur modifié en direct : ses ouvertures repartent de leur place au début du geste
        // (même celles déjà écartées par un mouvement précédent), puis suivent le mur.
        const current = new Map(project.document.elements.map((el) => [el.id, el]))
        from = liveBase.elements
        replaced = liveBase.elements.map((el) =>
          el.type === 'opening' ? el : (byId.get(el.id) ?? current.get(el.id) ?? el),
        )
      }
      set({
        project: {
          ...project,
          document: { ...project.document, elements: [...reconcileOpenings(from, replaced)] },
        },
        revision: revision + 1,
      })
    },

    endLiveEdit: () => {
      const base = liveBase
      liveBase = null
      const { project, history, revision } = get()
      if (!base || !project || project.document === base) {
        if (get().liveEditing) set({ liveEditing: false })
        return
      }
      set({
        history: planBinding ? EMPTY_HISTORY : { past: [...history.past, base].slice(-HISTORY_LIMIT), future: [] },
        liveEditing: false,
        revision: revision + 1,
      })
    },

    setPageSize: (width, height) => {
      const unit = get().project?.document.unit
      if (!unit) return
      const next = { width: clampPageDimension(width, unit), height: clampPageDimension(height, unit) }
      commit((doc) =>
        doc.page.width === next.width && doc.page.height === next.height
          ? doc
          : { ...doc, page: { ...doc.page, ...next } },
      )
      get().fitView()
    },

    updatePlanSettings: (patch) => {
      // Projet Plan : réglages écrits dans la scène, seule source (U5a).
      if (planBinding) {
        editPlanScene((scene) => withPlanSettings(scene, patch))
        return
      }
      commit((doc) => {
        if (!doc.plan) return doc
        const plan = { ...doc.plan, ...patch }
        const unchanged = (Object.keys(patch) as (keyof PlanSettings)[]).every(
          (key) => plan[key] === doc.plan![key],
        )
        return unchanged ? doc : { ...doc, plan }
      })
    },

    selectAll: () => {
      const { project } = get()
      if (!project) return
      set({
        selectedIds: selectActiveElements(get())
          .filter((el) => !el.locked && !el.hidden)
          .map((el) => el.id),
      })
    },

    copySelection: () => {
      const { project, selectedIds } = get()
      if (!project) return
      const selected = project.document.elements.filter((el) => selectedIds.includes(el.id))
      // Copier un mur emmène ses ouvertures.
      copyToClipboard(includeWallOpenings(project.document.elements, selected), project.document.unit)
    },

    pasteClipboard: () => {
      const { project } = get()
      if (!project) return
      const result = takePasteCopies(project.document.unit)
      if (result.status === 'unit-mismatch') {
        set({ notice: fr.notices.pasteUnitMismatch })
        return
      }
      if (result.status !== 'ok') return
      // Les copies collées vont sur le niveau actif, même si elles viennent d'un autre projet.
      const { activeLevelId } = get()
      const copies =
        activeLevelId === null
          ? result.elements
          : result.elements.map((el) => (isLevelIndependent(el) ? el : { ...el, levelId: activeLevelId }))
      if (copies.length === 0) return
      commit(
        (doc) => ({ ...doc, elements: [...doc.elements, ...copies] }),
        copies.map((el) => el.id),
      )
    },

    nudgeSelection: (dx, dy, now = Date.now()) => {
      const { project, selectedIds, history, revision } = get()
      if (!project || (dx === 0 && dy === 0)) return
      const movable = new Set(
        project.document.elements
          .filter((el) => selectedIds.includes(el.id) && !el.locked)
          .map((el) => el.id),
      )
      if (movable.size === 0) return

      const next: FabricsDocument = {
        ...project.document,
        elements: project.document.elements.map((el) =>
          movable.has(el.id) ? translateElement(el, dx, dy) : el,
        ),
      }
      const key = [...movable].sort().join(',')
      const merge =
        lastNudge !== null &&
        lastNudge.key === key &&
        lastNudge.revision === revision &&
        now - lastNudge.at < NUDGE_MERGE_MS &&
        (planBinding ? get().sceneHistory.canUndo : history.past.length > 0)

      if (merge) {
        // Même geste que le précédent : on met à jour sans empiler de nouvel état.
        mergeNextSceneStep = true
        set({ project: { ...project, document: next }, revision: revision + 1 })
      } else {
        commit(() => next)
      }
      lastNudge = { key, at: now, revision: get().revision }
    },

    // Les calques n'affichent que le niveau actif : l'ordre se change parmi ses éléments, et les
    // éléments des autres niveaux gardent leur place.
    reorderElement: (id, slot) =>
      commit((doc) => {
        const elements = reorderOnLevel(doc.elements, get().activeLevelId, (list) =>
          moveElementToSlot(list, id, slot),
        )
        return sameOrder(elements, doc.elements) ? doc : { ...doc, elements }
      }),

    stepElementOrder: (id, direction) =>
      commit((doc) => {
        const elements = reorderOnLevel(doc.elements, get().activeLevelId, (list) =>
          stepElement(list, id, direction),
        )
        return sameOrder(elements, doc.elements) ? doc : { ...doc, elements }
      }),

    undo: () => {
      if (collabHistory) {
        collabHistory.undo()
        return
      }
      if (planBinding) {
        planBinding.undo()
        return
      }
      const { project, history } = get()
      if (!project || history.past.length === 0) return
      const previous = history.past[history.past.length - 1]
      restore(previous, {
        past: history.past.slice(0, -1),
        future: [project.document, ...history.future],
      })
    },

    redo: () => {
      if (collabHistory) {
        collabHistory.redo()
        return
      }
      if (planBinding) {
        planBinding.redo()
        return
      }
      const { project, history } = get()
      if (!project || history.future.length === 0) return
      const [next, ...rest] = history.future
      restore(next, {
        past: [...history.past, project.document].slice(-HISTORY_LIMIT),
        future: rest,
      })
    },
  }
})

/**
 * Applique le résultat d'une modification de plusieurs éléments : les éléments renvoyés remplacent
 * ceux de même identifiant, les `removedIds` disparaissent, les autres ne bougent pas (ordre gardé).
 */
function replaceElements(
  elements: readonly CanvasElement[],
  result: { elements: readonly CanvasElement[]; removedIds: readonly string[] },
): CanvasElement[] {
  const byId = new Map(result.elements.map((el) => [el.id, el]))
  const removed = new Set(result.removedIds)
  return elements.flatMap((el) => (removed.has(el.id) ? [] : [byId.get(el.id) ?? el]))
}

/**
 * Applique un réordonnancement aux seuls éléments du niveau actif : ils reprennent, dans le
 * nouvel ordre, les places qu'ils occupaient ; les autres éléments ne bougent pas.
 */
function reorderOnLevel(
  elements: readonly CanvasElement[],
  levelId: string | null,
  reorder: (visible: readonly CanvasElement[]) => CanvasElement[],
): CanvasElement[] {
  if (levelId === null) return reorder(elements)
  const visible = elementsOnLevel(elements, levelId)
  const visibleIds = new Set(visible.map((el) => el.id))
  const reordered = reorder(visible)
  let next = 0
  return elements.map((el) => (visibleIds.has(el.id) ? reordered[next++] : el))
}

// M18 : toute modification du document d'un projet Plan (ou la fin d'un geste en direct) part dans
// sa scène Pascal.
useEditorStore.subscribe((state, previous) => {
  if (!planBinding) return
  if (state.project?.document === previous.project?.document && state.liveEditing === previous.liveEditing) return
  const merge = mergeNextSceneStep
  mergeNextSceneStep = false
  planBinding.localChanged({ merge })
})
