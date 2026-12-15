import { safeDownloadName } from '@fabrics/core/files'

/** Fait télécharger un fichier par le navigateur (sans serveur : le fichier reste sur l'appareil). */
/** Le nom est toujours nettoyé ici (M24 ter B4) : aucun format ne peut produire un nom refusé par Windows. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeDownloadName(fileName)
  document.body.appendChild(link)
  link.click()
  link.remove()
  // On laisse au navigateur le temps de démarrer le téléchargement avant de libérer l'adresse.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
