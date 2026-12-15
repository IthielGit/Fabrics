/**
 * Noms des fichiers téléchargés (M24 ter B4) : la seule mise en forme, pour l'application comme pour
 * l'éditeur 2D/3D. Un titre de projet comme « Exemple : maison à étage » contient des caractères
 * interdits sous Windows (`\ / : * ? " < > |`) et gênants sous macOS (`:`).
 */

/**
 * Nom de fichier sûr : sans caractères interdits par Windows (`\ / : * ? " < > |`), sans
 * caractères de contrôle ni points ou espaces en fin de nom. `fallback` sert si rien ne reste.
 */
export function sanitizeFileName(name: string, fallback: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex -- les caractères de contrôle sont interdits dans un nom de fichier
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
  return cleaned || fallback
}

/**
 * Nom d'un fichier au moment du téléchargement : la partie avant l'extension est nettoyée, l'extension
 * est gardée. Filet de sécurité de tous les téléchargements, quel que soit le format.
 */
export function safeDownloadName(fileName: string, fallback = 'fichier'): string {
  const match = /^(.*?)(\.[a-z0-9]{1,5})$/i.exec(fileName.trim())
  if (!match) return sanitizeFileName(fileName, fallback)
  return `${sanitizeFileName(match[1] ?? '', fallback)}${match[2]!.toLowerCase()}`
}
