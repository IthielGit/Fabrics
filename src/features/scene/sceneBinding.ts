// Liaison entre un projet Plan et sa scène (M18, lot C ; ADR 0004, 0005 ; M24 bis, U6).
//
// La scène vit dans un `Y.Doc` : local quand on travaille seul, partagé en collaboration (lot E).
// Elle est la seule source (D79, D88) : l'éditeur du plan y écrit (`pushScene`), et l'application lit
// la vue calculée (`FabricsDocument`, `readPlan`) pour les métrés, les cotes et les exports. Le
// chemin retour (document Fabrics → scène) a disparu en U6 ; seuls les anciens plans enregistrés sans
// scène passent une fois par `legacyPlanScene` à l'ouverture.
//
// Un seul historique (ADR 0005) : `Y.UndoManager`, qui n'annule que les gestes de cet éditeur.
// Sans React ni réseau : testée avec des `Y.Doc` en mémoire.

import * as Y from 'yjs'
import type { CanvasElement, FabricsDocument, Level } from '../../types/document'
import { createUndoStack } from '../collab/undoStack'
import { isLaterThan } from '../collab/yDocument'
import { deepEqual } from './deepEqual'
import { legacyPlanScene } from './migrate/legacyPlan'
import { emitModelChanged } from './modelEvents'
import type { PlanScene } from './sceneTypes'
import { settleScene } from './settle'
import { readPlan } from './view/planReading'
import {
  applySceneDiff,
  changedNodeIdsOf,
  isSceneSavedAtOnly,
  isYSceneEmpty,
  readScene,
  readSceneSavedAt,
  writeScene,
  writeSceneSavedAt,
  ySceneParts,
} from './yScene'

/** Origine des modifications faites dans cet éditeur : les seules que Ctrl+Z annule. */
export const SCENE_LOCAL_ORIGIN = Symbol('fabrics-scene-local')
/** Origine du premier envoi de la scène (ne s'annule pas). */
export const SCENE_SEED_ORIGIN = Symbol('fabrics-scene-seed')
/** Origine de la marque « enregistré dans Supabase ». */
export const SCENE_SAVED_ORIGIN = Symbol('fabrics-scene-saved')

export interface SceneHost {
  /** Vue du plan ouvert (calculée depuis la scène) ; celle d'un ancien plan sans scène à l'ouverture. */
  getDocument(): FabricsDocument | null
  /** Affiche une vue venue de la scène (éditeur du plan, autre personne, annuler / rétablir). */
  applyRemoteDocument(document: FabricsDocument, fromPeer: boolean): void
  /** Scène enregistrée du projet ouvert (M18, lot D) : point de départ, à la place de la vue. */
  getScene?(): PlanScene | null
  /** La scène a changé (à garder avec le projet : c'est elle qui est enregistrée). */
  onSceneChanged?(scene: PlanScene): void
  /** Heure serveur du dernier enregistrement du projet ouvert (collaboration). */
  getSavedAt?(): string | null
  onHistoryChange?(canUndo: boolean, canRedo: boolean): void
}

/** Vue recalculée, en gardant les objets de `previous` qui n'ont pas changé (affichage rapide). */
export function viewOfScene(scene: PlanScene, previous?: FabricsDocument | null): FabricsDocument {
  const view = readPlan(scene)
  if (!previous) return view
  const elements = reuse(previous.elements, view.elements)
  const levels = view.levels && previous.levels ? reuse(previous.levels, view.levels) : view.levels
  const same = deepEqual
  const result: FabricsDocument = {
    ...view,
    page: same(previous.page, view.page) ? previous.page : view.page,
    elements: sameList(previous.elements, elements) ? previous.elements : elements,
  }
  if (view.plan) result.plan = previous.plan && same(previous.plan, view.plan) ? previous.plan : view.plan
  if (levels) result.levels = previous.levels && sameList(previous.levels, levels) ? previous.levels : levels
  const unchanged =
    result.version === previous.version &&
    result.unit === previous.unit &&
    result.page === previous.page &&
    result.elements === previous.elements &&
    result.plan === previous.plan &&
    result.levels === previous.levels
  return unchanged ? previous : result
}

function reuse<T extends CanvasElement | Level>(previous: readonly T[], next: readonly T[]): T[] {
  const byId = new Map(previous.map((item) => [item.id, item]))
  return next.map((item) => {
    const before = byId.get(item.id)
    return before && deepEqual(before, item) ? before : item
  })
}

export { deepEqual }

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

export class SceneBinding {
  readonly ydoc: Y.Doc
  private readonly host: SceneHost
  private readonly undoManager: Y.UndoManager
  /** Dernière vue identique dans l'éditeur et dans le `Y.Doc` ; `null` avant `start`. */
  private synced: FabricsDocument | null = null
  /** Scène correspondant à `synced`. */
  private scene: PlanScene | null = null
  private pending: Set<string> | null = null
  private pendingFromPeer = false
  private destroyed = false
  private readonly onAfterTransaction: (transaction: Y.Transaction) => void
  private readonly onStackChange: () => void

  constructor(ydoc: Y.Doc, host: SceneHost) {
    this.ydoc = ydoc
    this.host = host
    const parts = ySceneParts(ydoc)
    // Une étape d'annulation par geste : chaque écriture ferme l'étape précédente (`stopCapturing`).
    this.onStackChange = () => this.host.onHistoryChange?.(this.canUndo(), this.canRedo())
    this.undoManager = createUndoStack(
      [parts.meta, parts.nodes],
      SCENE_LOCAL_ORIGIN,
      Number.MAX_SAFE_INTEGER,
      this.onStackChange,
    )
    this.onAfterTransaction = (transaction) => this.receive(transaction)
    ydoc.on('afterTransaction', this.onAfterTransaction)
  }

  get started(): boolean {
    return this.synced !== null
  }

  /** Scène actuelle (celle du `Y.Doc` vue par cet éditeur). */
  getScene(): PlanScene | null {
    return this.scene
  }

  /**
   * Première synchronisation. `Y.Doc` vide : on y écrit la scène du projet (celle d'un ancien plan sans
   * scène est convertie une fois). Sinon la scène partagée s'affiche, sauf si la scène du projet a été
   * enregistrée après elle (hors connexion).
   */
  start(): void {
    if (this.synced) return
    const local = this.host.getDocument()
    if (!local) return
    const stored = this.host.getScene?.()
    const own = stored ? settleScene(stored) : legacyPlanScene(local)
    if (isYSceneEmpty(this.ydoc)) {
      writeScene(this.ydoc, own, SCENE_SEED_ORIGIN)
      this.adopt(own, local, false)
    } else {
      const shared = readScene(this.ydoc)
      if (!shared) return
      const savedAt = readSceneSavedAt(this.ydoc)
      if (savedAt !== null && isLaterThan(this.host.getSavedAt?.(), savedAt)) {
        applySceneDiff(this.ydoc, shared, own, SCENE_SEED_ORIGIN)
        this.adopt(own, local, false)
      } else {
        this.adopt(shared, local, true)
      }
    }
    this.onStackChange()
  }

  /**
   * Scène venue de l'éditeur du plan (M19 A2) : écrite dans le `Y.Doc` comme un geste de cet
   * éditeur (une étape d'annulation), puis sa vue est affichée. Sans effet si rien n'a changé.
   */
  pushScene(next: PlanScene): void {
    if (!this.synced || !this.scene || deepEqual(next, this.scene)) return
    const shown = this.host.getDocument()
    if (!shown) return
    this.undoManager.stopCapturing()
    applySceneDiff(this.ydoc, this.scene, next, SCENE_LOCAL_ORIGIN)
    this.adopt(next, shown, false)
  }

  undo(): void {
    if (!this.synced) return
    this.undoManager.stopCapturing()
    this.undoManager.undo()
  }

  redo(): void {
    if (!this.synced) return
    this.undoManager.stopCapturing()
    this.undoManager.redo()
  }

  canUndo(): boolean {
    return this.undoManager.canUndo()
  }

  /** Nombre d'étapes qu'« annuler » peut défaire. */
  undoDepth(): number {
    return this.undoManager.undoStack.length
  }

  canRedo(): boolean {
    return this.undoManager.canRedo()
  }

  markSaved(savedAt: string): void {
    if (this.synced) writeSceneSavedAt(this.ydoc, savedAt, SCENE_SAVED_ORIGIN)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.ydoc.off('afterTransaction', this.onAfterTransaction)
    this.undoManager.destroy()
    this.synced = null
    this.scene = null
    this.pending = null
    this.pendingFromPeer = false
  }

  /** Retient la scène et affiche sa vue si elle diffère du document de l'éditeur. */
  private adopt(scene: PlanScene, shown: FabricsDocument, fromPeer: boolean, changedIds?: ReadonlySet<string>): void {
    const previous = this.scene
    this.scene = scene
    const view = viewOfScene(scene, shown)
    this.synced = view
    if (view !== shown) this.host.applyRemoteDocument(view, fromPeer)
    if (scene !== previous) this.host.onSceneChanged?.(scene)
    emitModelChanged({ scene, previous, changedNodeIds: changedIds ?? null })
  }

  private receive(transaction: Y.Transaction): void {
    if (!this.synced) return
    const origin = transaction.origin
    if (origin === SCENE_LOCAL_ORIGIN || origin === SCENE_SEED_ORIGIN || origin === SCENE_SAVED_ORIGIN) return
    if (transaction.changed.size === 0 || isSceneSavedAtOnly(this.ydoc, transaction)) return
    const ids = changedNodeIdsOf(this.ydoc, transaction)
    if (ids.size === 0 && !transaction.changed.has(ySceneParts(this.ydoc).meta as never)) return
    if (origin !== this.undoManager) this.pendingFromPeer = true
    this.pending = this.pending ? new Set([...this.pending, ...ids]) : ids
    this.applyShared(this.pending)
  }

  private applyShared(changedIds: ReadonlySet<string>): void {
    const fromPeer = this.pendingFromPeer
    this.pending = null
    this.pendingFromPeer = false
    const shared = readScene(this.ydoc, this.scene, changedIds)
    const shown = this.host.getDocument()
    if (!shared || !shown) return
    this.adopt(shared, shown, fromPeer, changedIds)
  }
}
