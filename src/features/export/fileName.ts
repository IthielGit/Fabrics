import { sanitizeFileName } from '@fabrics/core/files'

// Nettoyage du nom : la fonction unique vit dans le module de base (M24 ter B4), partagée avec l'éditeur.
export { sanitizeFileName }

export type ExportFileType = 'png' | 'jpg' | 'pdf' | 'csv' | 'xlsx' | 'dxf' | 'ifc' | 'zip' | 'glb'

/**
 * Nom complet : ajoute l'extension si l'utilisateur ne l'a pas déjà saisie. `suffix` (« -client »)
 * s'ajoute après le nettoyage et avant l'extension, sans doublon si le nom le porte déjà.
 */
export function exportFileName(name: string, type: ExportFileType | 'svg', fallback: string, suffix = ''): string {
  let base = sanitizeFileName(name, fallback)
  const extension = `.${type}`
  const hasExtension = base.toLowerCase().endsWith(extension) && base.length > extension.length
  if (!suffix) return hasExtension ? base : `${base}${extension}`
  if (hasExtension) base = base.slice(0, -extension.length)
  if (!base.toLowerCase().endsWith(suffix.toLowerCase())) base += suffix
  return `${base}${extension}`
}
