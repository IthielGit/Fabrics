import { zipSync } from 'fflate'
import type { Level } from '../../types/document'
import { sanitizeFileName } from './fileName'

/**
 * Exports « un fichier par niveau » (DXF, D60 ; PDF des métrés des grands bâtiments, M24) : noms
 * « <nom> - <niveau> », puis un seul fichier tel quel ou plusieurs réunis dans un `.zip`.
 */

/** Nom de fichier de chaque niveau, dans l'ordre donné ; deux niveaux du même nom reçoivent un numéro. */
export function levelFileNames(baseName: string, levels: readonly Pick<Level, 'name'>[], extension: string): string[] {
  const used = new Set<string>()
  return levels.map((level) => {
    let name = sanitizeFileName(`${baseName} - ${level.name}`, baseName)
    // Deux niveaux du même nom : on ajoute un numéro pour ne pas écraser un fichier dans le zip.
    for (let n = 2; used.has(name.toLowerCase()); n++) name = sanitizeFileName(`${baseName} - ${level.name} ${n}`, baseName)
    used.add(name.toLowerCase())
    return `${name}.${extension}`
  })
}

export interface NamedFile {
  name: string
  bytes: Uint8Array
}

/** Un seul fichier : tel quel (type `type`) ; plusieurs : réunis dans `zipName`. */
export function packFiles(files: readonly NamedFile[], zipName: string, type: string): { name: string; blob: Blob } | null {
  if (files.length === 0) return null
  if (files.length === 1) return { name: files[0].name, blob: new Blob([files[0].bytes as BlobPart], { type }) }
  const zipped = zipSync(Object.fromEntries(files.map((f) => [f.name, f.bytes])))
  return { name: zipName, blob: new Blob([zipped as BlobPart], { type: 'application/zip' }) }
}

/**
 * Plan assez grand pour proposer d'office un PDF des métrés par niveau (M24, choix de l'utilisateur
 * le 2026-11-30) : au-delà de 5 000 éléments, le PDF du bâtiment entier dépasse le seuil de temps de
 * D24-1 ; un PDF par niveau reste sous ce seuil. Un bâtiment d'un seul niveau n'est pas découpé.
 */
export const LARGE_PLAN_ELEMENTS = 5000

export function suggestPdfPerLevel(elementCount: number, levelCount: number): boolean {
  return levelCount > 1 && elementCount > LARGE_PLAN_ELEMENTS
}
