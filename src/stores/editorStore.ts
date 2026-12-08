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
import { moveElementToSlot, sameOrder, stepElement } from '../features/documents/layers'
import { validActiveLevelId } from '../features/documents/levels'
import { fr } from '../i18n/fr'
import type { Guide } from '../features/geometry/guides'
import { translateElement } from '../features/geometry/transform'
import { fitToScreen, type Size } from '../features/geometry/viewport'
import { pxPerUnit } from '../features/units/scale'
import { elementsOnLevel } from '../features/documents/levels'
import type { CanvasElement, FabricsDocument, PlanSettings, Project } from '../types/document'

/** Outils de l'éditeur Visuel (Konva). Les plans ont leurs outils dans leur éditeur 2D (M24 bis, U6). */
export type EditorTool =
  | 'select'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'text'
  /** Poser un commentaire (M16) ; avec un compte connecté seulement. */
  | 'comment'

/** Onglet du panneau de droite (Visuel) ; « Métrés » : panneau de lecture d'un plan partagé. */
export type SidePanelTab = 'properties' | 'layers' | 'history' | 'comments' | 'measurements'
export type SaveStatus = 'saved' | 'saving' | 'error'

export const HISTORY_LIMIT = 100
/** Des appuis rapprochés sur les flèches comptent pour un seul état d'historique. */
export const NUDGE_MERGE_MS = 600

interface History {
  past: FabricsDocument[]
  future: FabricsDocument[]
}

interface EditorState {
  project: Project | null
  selectedIds: string[]
  activeTool: EditorTool
  /** Onglet ouvert du panneau de droite ; état d'interface. */
  sidePanelTab: SidePanelTab
  /** Tiroir des panneaux ouvert sur petit écran (sans effet sur grand écran) ; état d'interface. */
  sidePanelOpen: boolean
  /** Texte en cours d'édition dans la zone de saisie superposée (état d'interface, pas du document). */
  editingTextId: string | null
  /** Niveau affiché (plans uniquement), celui de l'éditeur du plan ; état d'interface, hors historique. */
  activeLevelId: string | null
  /** Cotes automatiques du plan (M10 ter lot B) : aucune, Client ou Exécution ; état d'interface, hors historique. */
  dimensioningMode: DimensioningMode
  /** Version des métrés affichée dans le panneau ; la fenêtre Exporter s'ouvre dessus (état d'interface, hors historique). */
  metresVersion: MetresVersion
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
  setSidePanelTab: (tab: SidePanelTab) => void
  setSidePanelOpen: (open: boolean) => void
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
  setSaveStatus: (status: SaveStatus) => void
  renameProject: (name: string) => void

  /** Change de niveau : la sélection est vidée (on ne sélectionne que sur le niveau actif). */
  setActiveLevel: (id: string) => void
  setDimensioningMode: (mode: DimensioningMode) => void
  setMetresVersion: (version: MetresVersion) => void
  addElement: (element: CanvasElement) => void
  /** Remplace des éléments (par identifiant) : un seul état d'historique par appel. */
  replaceElements: (elements: CanvasElement[]) => void
  updateElements: (ids: string[], updater: (element: CanvasElement) => CanvasElement) => void
  /** Supprime `ids`. */
  removeElements: (ids: string[]) => void
  duplicateElements: (ids: string[]) => void
  /**
   * Geste en direct (par exemple glisser un sommet) : `beginLiveEdit` mémorise l'état de départ,
   * `liveReplaceElements` met à jour le document à chaque mouvement sans toucher à l'historique,
   * `endLiveEdit` empile l'état de départ une seule fois (annuler revient avant le geste).
   */
  beginLiveEdit: () => void
  liveReplaceElements: (elements: CanvasElement[]) => void
  endLiveEdit: () => void
  /** Modifie les réglages du plan (échelle, grille, murs par défaut), écrits dans sa scène ; sans effet dans un visuel. */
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
  ) {
    const { project, history, revision } = get()
    // Projet Plan : seul l'éditeur du plan l'écrit, dans sa scène (M24 bis, U6) ; le document affiché
    // n'en est que la lecture.
    if (!project || planBinding) return
    const next = change(project.document)
    if (next === project.document) return
    set({
      project: { ...project, document: next },
      history: { past: [...history.past, project.document].slice(-HISTORY_LIMIT), future: [] },
      revision: revision + 1,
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
    sidePanelTab: 'properties',
    sidePanelOpen: false,
    editingTextId: null,
    activeLevelId: null,
    dimensioningMode: 'none',
    metresVersion: 'execution',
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
        editingTextId: null,
        // On ouvre un plan sur son niveau le plus bas (le rez-de-chaussée).
        activeLevelId: validActiveLevelId(project.document.levels, null),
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
      // Les guides d'un outil ne restent pas à l'écran après lui.
      set({ activeTool, guides: [] })
    },
    setSidePanelTab: (sidePanelTab) => set({ sidePanelTab }),
    setSidePanelOpen: (sidePanelOpen) => set({ sidePanelOpen }),
    setNotice: (notice, tone = 'info') => set({ notice, noticeTone: tone }),
    replaceDocument: (document) => commit(() => document, [], { editingTextId: null }),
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

    setDimensioningMode: (dimensioningMode) => set({ dimensioningMode }),
    setMetresVersion: (metresVersion) => set({ metresVersion }),
    addElement: (element) => {
      commit((doc) => ({ ...doc, elements: [...doc.elements, element] }), [element.id])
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

    removeElements: (requested) => {
      const target = new Set(requested)
      commit(
        (doc) => {
          const elements = doc.elements.filter((el) => !target.has(el.id))
          return elements.length === doc.elements.length ? doc : { ...doc, elements }
        },
        get().selectedIds.filter((id) => !target.has(id)),
      )
    },

    duplicateElements: (ids) => {
      const { project } = get()
      if (!project) return
      const target = new Set(ids)
      const selected = project.document.elements.filter((el) => target.has(el.id))
      const copies = cloneElements(selected, duplicateOffset(project.document.unit))
      if (copies.length === 0) return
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
      set({
        project: {
          ...project,
          document: { ...project.document, elements: project.document.elements.map((el) => byId.get(el.id) ?? el) },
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
        history: { past: [...history.past, base].slice(-HISTORY_LIMIT), future: [] },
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

    // Projet Plan : réglages écrits dans la scène, seule source (U5a).
    updatePlanSettings: (patch: Partial<PlanSettings>) => editPlanScene((scene) => withPlanSettings(scene, patch)),

    selectAll: () => {
      const { project } = get()
      if (!project) return
      set({
        selectedIds: project.document.elements
          .filter((el) => !el.locked && !el.hidden)
          .map((el) => el.id),
      })
    },

    copySelection: () => {
      const { project, selectedIds } = get()
      if (!project) return
      const selected = project.document.elements.filter((el) => selectedIds.includes(el.id))
      copyToClipboard(selected, project.document.unit)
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
      const copies = result.elements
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
        history.past.length > 0

      if (merge) {
        // Même geste que le précédent : on met à jour sans empiler de nouvel état.
        set({ project: { ...project, document: next }, revision: revision + 1 })
      } else {
        commit(() => next)
      }
      lastNudge = { key, at: now, revision: get().revision }
    },

    reorderElement: (id, slot) =>
      commit((doc) => {
        const elements = moveElementToSlot(doc.elements, id, slot)
        return sameOrder(elements, doc.elements) ? doc : { ...doc, elements }
      }),

    stepElementOrder: (id, direction) =>
      commit((doc) => {
        const elements = stepElement(doc.elements, id, direction)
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
