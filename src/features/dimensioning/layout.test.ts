import { describe, expect, it } from 'vitest'
import { dimensionTextRow, fitRoomLabel, labelBox, labelRows, placeLabels, splitTitle, styleOf } from './layout'

describe('mise en page des textes des cotes', () => {
  it('le chiffre tient entre les traits : au-dessus, au milieu', () => {
    expect(dimensionTextRow(3600, '3600', 180)).toBe('above')
  })

  it('petite cote : en alternance un rang plus haut ou sous la ligne', () => {
    expect(dimensionTextRow(200, '200', 180, 0)).toBe('above2')
    expect(dimensionTextRow(200, '200', 180, 1)).toBe('below')
    expect(dimensionTextRow(200, '200', 180, 2)).toBe('above2')
  })

  it('une étiquette occupe la largeur de sa plus longue ligne (titre en gras agrandi 1,4 × compris)', () => {
    const box = labelBox(['F01', '1200 / 1350'], 0, 0, 100)
    expect(box.maxX - box.minX).toBeCloseTo(11 * 0.56 * 100 + 40)
    expect(box.maxY - box.minY).toBeCloseTo((1.4 + 1.25) * 100 + 20)
    const wide = labelBox(['Bibliothèque', '21,52 m²'], 0, 0, 100)
    expect(wide.maxX - wide.minX).toBeCloseTo(12 * 0.56 * 100 * 1.4 * 1.15 + 40)
  })

  it('une étiquette qui en chevauche une autre prend son autre emplacement', () => {
    const placed = placeLabels(
      [
        { id: 'room', x: 0, y: 0, lines: ['Salle de bain', '5,50 m²'] },
        { id: 'door', x: 0, y: 100, lines: ['P01', '800 / 2100'], alternatives: [{ x: 0, y: 2000 }] },
      ],
      180,
    )
    expect(placed[0]).toEqual({ id: 'room', x: 0, y: 0, lines: ['Salle de bain', '5,50 m²'] })
    expect(placed[1]).toEqual({ id: 'door', x: 0, y: 2000, lines: ['P01', '800 / 2100'] })
  })

  it('sans emplacement libre : celui qui chevauche le moins', () => {
    const placed = placeLabels(
      [
        { id: 'a', x: 0, y: 0, lines: ['AAAAAAAA'] },
        { id: 'b', x: 0, y: 0, lines: ['B'], alternatives: [{ x: 600, y: 0 }] },
      ],
      100,
    )
    expect(placed[1].x).toBe(600)
  })

  it('une étiquette évite les lignes des cotes', () => {
    // Chaîne horizontale qui passe juste sous l'étiquette d'une pièce.
    const obstacles = [{ minX: -2000, maxX: 2000, minY: 255, maxY: 345 }]
    const [label] = placeLabels([{ id: 'room', x: 0, y: 300, lines: ['Chambre', '12,00 m²'] }], 180, obstacles)
    const box = labelBox(label.lines, label.x, label.y, 180)
    expect(box.maxY < 300 - 45 || box.minY > 300 + 45).toBe(true)
  })

  it('une étiquette de pièce reste dans sa pièce quand c’est possible', () => {
    const obstacles = [{ minX: 0, maxX: 4000, minY: 255, maxY: 345 }]
    const bounds = { minX: 0, minY: 0, maxX: 4000, maxY: 3000 }
    const [label] = placeLabels([{ id: 'room', x: 2000, y: 300, lines: ['Chambre'], bounds }], 180, obstacles)
    expect(label.y).toBeGreaterThan(300)
    expect(label.y).toBeLessThan(3000)
    expect(label.bounds).toBeUndefined()
  })

  it('une étiquette d’escalier ou de trémie évite les murs ; un nom de pièce et un repère d’ouverture, non', () => {
    const wall = [{ minX: -100, maxX: 100, minY: -3000, maxY: 3000 }]
    const [stair] = placeLabels([{ id: 'stair-s', x: 0, y: 0, lines: ['16 CM × 18'] }], 180, [], wall)
    const box = labelBox(stair.lines, stair.x, stair.y, 180)
    expect(box.maxX <= -100 || box.minX >= 100).toBe(true)
    const [room] = placeLabels([{ id: 'room-r', x: 0, y: 0, lines: ['Cuisine'] }], 180, [], wall)
    expect([room.x, room.y]).toEqual([0, 0])
  })
})

describe('fitRoomLabel', () => {
  const room = (width: number, name: string) => ({
    id: 'room-1',
    x: 0,
    y: 0,
    lines: [name, '4,80 m²'],
    bounds: { minX: -width / 2, minY: -1500, maxX: width / 2, maxY: 1500 },
  })

  it('laisse tel quel le nom qui tient dans sa pièce', () => {
    const label = room(6000, 'Séjour')
    expect(fitRoomLabel(label, 200)).toBe(label)
  })

  it("coupe en deux lignes le nom d'une petite pièce, sans dépasser ses murs", () => {
    const fitted = fitRoomLabel(room(1900, 'WC et buanderie'), 200)
    expect(fitted.lines).toEqual(['WC et', 'buanderie', '4,80 m²'])
    expect(fitted.titleLines).toBe(2)
    const { width, rows } = labelRows(fitted.lines, 200, styleOf(fitted))
    expect(width).toBeLessThanOrEqual(1900)
    expect(rows.map((row) => row.bold)).toEqual([true, true, false])
  })

  it("réduit le titre d'un seul mot trop large", () => {
    const fitted = fitRoomLabel(room(1500, 'Dressing'), 200)
    expect(fitted.lines[0]).toBe('Dressing')
    expect(fitted.titleEm).toBeLessThan(1.4)
  })

  it('coupe un nom entre deux mots, en lignes équilibrées', () => {
    expect(splitTitle('Salle de bains')).toEqual(['Salle', 'de bains'])
    expect(splitTitle('Dressing')).toBeNull()
  })
})
