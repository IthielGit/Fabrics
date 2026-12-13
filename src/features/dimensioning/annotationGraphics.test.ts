import { describe, expect, it } from 'vitest'
import { annotationGraphics } from './annotationGraphics'
import { boxesOverlap, textBox } from './conflicts'

describe('cotes automatiques en traits de dessin', () => {
  it('une cote horizontale : ligne, deux lignes d’attache, deux traits obliques, un texte droit', () => {
    const { lines, texts } = annotationGraphics(
      { dimensions: [{ id: 'd', points: [0, 0, 6000, 0], offset: -800 }], labels: [] },
      100,
    )
    expect(lines).toHaveLength(5)
    expect(lines[0]).toMatchObject({ x1: 0, y1: -800, x2: 6000, y2: -800 })
    expect(texts).toEqual([{ x: 3000, y: -835, text: '600', size: 100, category: 'dimensions', anchor: 'middle' }])
  })

  it('une cote verticale : texte tourné de -90°, lu de bas en haut', () => {
    const { texts } = annotationGraphics(
      { dimensions: [{ id: 'd', points: [0, 0, 0, 4200], offset: 800 }], labels: [] },
      100,
    )
    expect(texts[0].angle).toBe(-90)
    expect(texts[0].text).toBe('420')
  })

  it('une chaîne intérieure (décalage nul) n’a pas de lignes d’attache', () => {
    const { lines } = annotationGraphics(
      { dimensions: [{ id: 'd', points: [0, 0, 200, 0], offset: 0 }], labels: [] },
      100,
    )
    expect(lines).toHaveLength(3)
  })

  it('une étiquette : une ligne de texte par ligne, la première en gras', () => {
    const { texts } = annotationGraphics(
      { dimensions: [], labels: [{ id: 'l', x: 0, y: 0, lines: ['Chambre', '4000 × 3000', '12,00 m²'] }] },
      100,
    )
    expect(texts.map((t) => [t.text, t.bold])).toEqual([
      ['Chambre', true],
      ['4000 × 3000', false],
      ['12,00 m²', false],
    ])
  })

  it('aucun chiffre sur un autre ni sur un trait : petites cotes d’une chaîne, chaîne extérieure, hauteur de baie', () => {
    // Chaîne 1 : 100 / 30 / 120 (fenêtre, hauteur 100) / 30 / 100 ; chaîne 2 plus loin ; ligne d'attache de la
    // chaîne 2 au milieu de la fenêtre (comme l'axe d'un refend).
    const chain1 = [0, 1000, 1300, 2500, 2800, 3800]
    const dimensions = [
      ...chain1.slice(0, -1).map((u, k) => ({
        id: `c1-${k}`,
        points: [u, 0, chain1[k + 1], 0] as [number, number, number, number],
        offset: -800,
        chainIndex: k,
        ...(k === 2 ? { note: '100' } : {}),
      })),
      { id: 'c2-0', points: [0, 0, 1900, 0] as [number, number, number, number], offset: -1400, chainIndex: 0 },
      { id: 'c2-1', points: [1900, 0, 3800, 0] as [number, number, number, number], offset: -1400, chainIndex: 1 },
    ]
    const { lines, texts } = annotationGraphics({ dimensions, labels: [] }, 125)
    const boxes = texts.map((t) => textBox(t))
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) expect(boxesOverlap(boxes[i], boxes[j]), `${texts[i].text} / ${texts[j].text}`).toBe(false)
    }
    // Ligne d'attache verticale de la chaîne 2 à x = 1900 : elle ne traverse ni la hauteur ni un chiffre.
    const attach = lines.find((l) => l.x1 === 1900 && l.x2 === 1900 && l.weight === 'hair')!
    for (const box of boxes) {
      const crosses = box.x0 < 1900 && box.x1 > 1900 && box.y0 < Math.max(attach.y1, attach.y2) && box.y1 > Math.min(attach.y1, attach.y2)
      expect(crosses).toBe(false)
    }
    const note = texts.find((t) => t.text === '100' && t.tone === 'mark')!
    expect(note.x).toBeGreaterThan(1300)
    expect(note.x).toBeLessThan(2500)
  })
})
