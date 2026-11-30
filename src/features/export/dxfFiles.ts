import { strToU8 } from 'fflate'
import type { FabricsDocument } from '../../types/document'
import { sortLevels } from '../documents/levels'
import { levelDxf, type DxfPlanOptions } from './dxfPlan'
import { levelFileNames, packFiles } from './levelFiles'

export type DxfScope = 'level' | 'building'

export interface DxfFile {
  name: string
  text: string
}

/** Hauteur des textes du DXF (mm sur le plan) : 2,5 mm sur le papier à l'échelle du projet. */
export function dxfFontMm(scale: number | undefined): number {
  return (scale && scale > 0 ? scale : 50) * 2.5
}

/**
 * Un fichier DXF par niveau (D60) : le niveau affiché, ou tous les niveaux du plus bas au plus haut.
 * Nom : « <nom> - <niveau>.dxf ».
 */
export function buildDxfFiles(
  document: Pick<FabricsDocument, 'elements' | 'levels'>,
  baseName: string,
  scope: DxfScope,
  activeLevelId: string | null,
  options: DxfPlanOptions,
): DxfFile[] {
  const levels = sortLevels(document.levels ?? [])
  const chosen = scope === 'level' ? levels.filter((l) => l.id === activeLevelId) : levels
  const names = levelFileNames(baseName, chosen, 'dxf')
  return chosen.map((level, i) => ({ name: names[i], text: levelDxf(document, level.id, options) }))
}

/** Un seul fichier : tel quel ; plusieurs : réunis dans un `.zip`. */
export function packDxfFiles(files: readonly DxfFile[], zipName: string): { name: string; blob: Blob } | null {
  return packFiles(files.map((f) => ({ name: f.name, bytes: strToU8(f.text) })), zipName, 'application/dxf')
}
