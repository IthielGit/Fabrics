/**
 * Format enregistré d'un projet Plan à partir de M18 (plan M18, lot D) : la scène Pascal, et elle
 * seule (ADR 0001). Les projets Visuel gardent leur `FabricsDocument`.
 *
 * `version: 5` suit les versions de `FabricsDocument` (1 à 4) : une ancienne version de Fabrics qui
 * ouvre ce document le refuse proprement (« version plus récente »), sans l'écraser.
 *
 * Lot Performance 2 : ce fichier reste léger (l'accueil et l'enregistrement l'importent). Les deux
 * conversions, qui tirent le moteur de Pascal, sont chargées à la demande (`import()` dynamique) :
 * `toStoredDocument` (ancien plan sans scène) et `viewOfStoredScene`. `architecture.test.ts` le vérifie.
 */
import type { CanvasElement, FabricsDocument, Project } from '../../types/document'
import type { PlanScene } from './sceneTypes'
import { SCENE_FORMAT } from './yScene'

export const SCENE_DOCUMENT_VERSION = 5

export interface SceneDocument {
  format: 'pascal-scene'
  version: typeof SCENE_DOCUMENT_VERSION
  /** Format de la scène elle-même (`yScene.SCENE_FORMAT`). */
  sceneFormat: number
  scene: PlanScene
}

export function isSceneDocument(value: unknown): value is SceneDocument {
  return typeof value === 'object' && value !== null && (value as { format?: unknown }).format === 'pascal-scene'
}

/** Document à enregistrer : la scène pour un projet Plan, le document Fabrics pour un Visuel. */
export async function toStoredDocument(project: Pick<Project, 'kind' | 'document' | 'scene'>): Promise<FabricsDocument | SceneDocument> {
  if (project.kind !== 'plan') return project.document
  // Ancien plan encore sans scène : conversion chargée seulement dans ce cas.
  const scene = project.scene ?? (await import('./sceneBinding')).planToScene(project.document)
  return sceneDocumentOf(scene)
}

/** Document enregistré d'une scène Pascal. */
export function sceneDocumentOf(scene: PlanScene): SceneDocument {
  return { format: 'pascal-scene', version: SCENE_DOCUMENT_VERSION, sceneFormat: SCENE_FORMAT, scene }
}

/** Vue affichée par l'éditeur actuel (ADR 0004) depuis une scène enregistrée. */
export async function viewOfStoredScene(document: SceneDocument): Promise<FabricsDocument> {
  const { sceneToFabricsView } = await import('./view/toFabricsView')
  return sceneToFabricsView(document.scene)
}

/** Images (identifiants du stockage) utilisées par une scène. */
export function sceneAssetIds(scene: PlanScene): Set<string> {
  const ids = new Set<string>()
  for (const node of Object.values(scene.nodes)) {
    const element = node.element as Partial<CanvasElement> | undefined
    if (element?.type === 'image' && typeof element.assetId === 'string') ids.add(element.assetId)
  }
  return ids
}
