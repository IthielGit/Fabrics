import { unzlibSync } from 'fflate'

/**
 * Contenu dessiné d'un PDF, page par page (M24, 24.4) : chaque flux décompressé, sans les métadonnées
 * (dates de création, identifiants) qui changent d'un export à l'autre. Sert à comparer un PDF à sa
 * référence : textes, positions et traits.
 */
export function pdfContentStreams(bytes: Uint8Array): string[] {
  const raw = new TextDecoder('latin1').decode(bytes)
  const streams: string[] = []
  for (const match of raw.matchAll(/(?<!end)stream\r?\n/g)) {
    const start = match.index + match[0].length
    const end = raw.indexOf('endstream', start)
    try {
      streams.push(new TextDecoder('latin1').decode(unzlibSync(bytes.subarray(start, end))))
    } catch {
      streams.push(raw.slice(start, end))
    }
  }
  return streams
}
