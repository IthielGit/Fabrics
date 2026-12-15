import { describe, expect, it } from 'vitest'
import { safeDownloadName, sanitizeFileName } from './file-name'

describe('noms des fichiers téléchargés (M24 ter B4)', () => {
  it('retire les caractères interdits du titre', () => {
    expect(sanitizeFileName('Exemple : maison à étage (2)', 'plan')).toBe('Exemple maison à étage (2)')
    expect(sanitizeFileName('a/b\\c*d?e"f<g>h|i', 'plan')).toBe('a b c d e f g h i')
  })

  it('garde l’extension, pour chaque format', () => {
    for (const ext of ['pdf', 'png', 'jpg', 'csv', 'xlsx', 'dxf', 'ifc', 'zip', 'glb', 'svg', 'json']) {
      expect(safeDownloadName(`Exemple : maison à étage (2).${ext}`)).toBe(`Exemple maison à étage (2).${ext}`)
    }
  })

  it('donne un nom même quand rien ne reste', () => {
    expect(safeDownloadName('::.pdf')).toBe('fichier.pdf')
    expect(safeDownloadName('***')).toBe('fichier')
  })
})
