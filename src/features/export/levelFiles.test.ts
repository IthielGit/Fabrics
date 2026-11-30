import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { LARGE_PLAN_ELEMENTS, levelFileNames, packFiles, suggestPdfPerLevel } from './levelFiles'

describe('fichiers par niveau', () => {
  it('nomme « <nom> - <niveau> », numérote deux niveaux du même nom', () => {
    expect(levelFileNames('Maison', [{ name: 'RDC' }, { name: 'R+1' }, { name: 'RDC' }], 'pdf')).toEqual([
      'Maison - RDC.pdf',
      'Maison - R+1.pdf',
      'Maison - RDC 2.pdf',
    ])
  })

  it('un seul fichier tel quel, plusieurs dans un zip, aucun : rien', async () => {
    const a = { name: 'a.pdf', bytes: new Uint8Array([1, 2]) }
    const b = { name: 'b.pdf', bytes: new Uint8Array([3]) }
    expect(packFiles([a], 'x.zip', 'application/pdf')?.name).toBe('a.pdf')
    const packed = packFiles([a, b], 'x.zip', 'application/pdf')
    expect(packed?.name).toBe('x.zip')
    const files = unzipSync(new Uint8Array(await packed!.blob.arrayBuffer()))
    expect(Object.keys(files)).toEqual(['a.pdf', 'b.pdf'])
    expect(packFiles([], 'x.zip', 'application/pdf')).toBeNull()
  })

  it('PDF par niveau proposé d’office au-delà de 5 000 éléments, jamais pour un seul niveau', () => {
    expect(suggestPdfPerLevel(LARGE_PLAN_ELEMENTS, 4)).toBe(false)
    expect(suggestPdfPerLevel(LARGE_PLAN_ELEMENTS + 1, 4)).toBe(true)
    expect(suggestPdfPerLevel(20_000, 1)).toBe(false)
  })
})
