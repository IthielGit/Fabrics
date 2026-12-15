import { getProjectFileSink, type ProjectFileSink, safeDownloadName } from '@fabrics/core'

/** Persist before reporting a successful download; a failed save is shown by the export UI. */
export async function downloadProjectFile(
  blob: Blob,
  name: string,
  sink: ProjectFileSink | null = getProjectFileSink(),
) {
  // Nom toujours nettoyé (M24 ter B4) : aucun format ne produit un nom refusé par Windows.
  name = safeDownloadName(name)
  await sink?.({ blob, name })
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
