import type { FabricsDocument } from '../../../types/document'
import type { PlanScene } from '../sceneTypes'
import { settleScene } from '../settle'
import { fabricsToScene } from './fromFabrics'

/**
 * Ancien plan, enregistré avant la scène (document Fabrics de M1 à M17), converti en scène telle que le
 * moteur la garde. Sert seulement à ouvrir ces anciens fichiers et anciennes versions (M24 bis, U6) :
 * l'éditeur n'écrit plus jamais le plan par ce chemin.
 */
export function legacyPlanScene(document: FabricsDocument): PlanScene {
  return settleScene(fabricsToScene(document).scene)
}
