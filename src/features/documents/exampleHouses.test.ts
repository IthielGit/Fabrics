import { describe, expect, it } from 'vitest'
import { computeBuildingMeasurements } from '../measurements/measurements'
import { metresWarnings } from '../measurements/warnings'
import { pointInOrOnRing, toPoints } from '../geometry/polygon'
import { fabricsToScene } from '../scene/migrate/fromFabrics'
import { canConvertRoof } from '../scene/migrate/roofStairNodes'
import { createExampleHouseProject } from './createProject'
import { EXAMPLE_HOUSE_IDS, type ExampleHouseId } from './exampleHouses'

const NOW = new Date('2026-12-16T10:00:00.000Z')

/** Coins d'un objet posé par son coin haut-gauche et tourné autour de ce coin, rapprochés de 2 mm de son centre. */
function corners(el: { x: number; y: number; width: number; depth: number; rotation: number }) {
  const a = (el.rotation * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [
    [2, 2],
    [el.width - 2, 2],
    [el.width - 2, el.depth - 2],
    [2, el.depth - 2],
  ].map(([u, v]) => ({ x: el.x + u * c - v * s, y: el.y + u * s + v * c }))
}

/** Rectangle englobant d'un objet tourné (pour repérer deux meubles posés l'un sur l'autre). */
function bounds(el: { x: number; y: number; width: number; depth: number; rotation: number }) {
  const pts = corners(el)
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/** Surface au sol des pièces d'un niveau, en m² (deux décimales). */
function roomAreas(id: ExampleHouseId) {
  const document = createExampleHouseProject(id, NOW).document
  const building = computeBuildingMeasurements(document)
  return building.levels.map(({ measurements }) => measurements.rooms.map((room) => [room.name, Math.round(room.area / 10_000) / 100]))
}

describe('maisons d’exemple dessinées d’après photo', () => {
  for (const id of EXAMPLE_HOUSE_IDS) {
    describe(id, () => {
      const project = () => createExampleHouseProject(id, NOW)

      it('s’ouvre sans aucune alerte de métrés', () => {
        const document = project().document
        expect(metresWarnings(document, computeBuildingMeasurements(document))).toEqual([])
      })

      it('pose chaque ouverture sur un mur du même niveau', () => {
        const { elements } = project().document
        const walls = new Map(elements.filter((e) => e.type === 'wall').map((e) => [e.id, e]))
        for (const e of elements) if (e.type === 'opening') expect(walls.get(e.wallId)?.levelId).toBe(e.levelId)
      })

      it('pose chaque meuble dans une pièce ou sur une terrasse de son niveau', () => {
        const { elements } = project().document
        const areas = elements.flatMap((e) =>
          e.type === 'room' || e.type === 'platform' ? [{ levelId: e.levelId, polygon: toPoints(e.points) }] : [],
        )
        const misplaced = elements
          .flatMap((e) => (e.type === 'furniture' ? [e] : []))
          .filter((item) => !areas.some((a) => a.levelId === item.levelId && corners(item).every((p) => pointInOrOnRing(p, a.polygon))))
          .map((e) => e.name)
        expect(misplaced).toEqual([])
      })

      it('ne pose pas deux meubles l’un sur l’autre (tapis, tables basses et chaises de table exceptés)', () => {
        const { elements } = project().document
        // Le tapis passe sous le salon ; les chaises glissent un peu sous la table.
        const layered = new Set(['rug-rect', 'rug-round', 'chair', 'coffee-table'])
        const items = elements.flatMap((e) => (e.type === 'furniture' && !layered.has(e.symbol) ? [{ e, b: bounds(e) }] : []))
        const clashes: string[] = []
        items.forEach((a, i) =>
          items.slice(i + 1).forEach((b) => {
            if (a.e.levelId !== b.e.levelId) return
            const dx = Math.min(a.b.x2, b.b.x2) - Math.max(a.b.x1, b.b.x1)
            const dy = Math.min(a.b.y2, b.b.y2) - Math.max(a.b.y1, b.b.y1)
            if (dx > 0 && dy > 0) clashes.push(`${a.e.name} / ${b.e.name}`)
          }),
        )
        expect(clashes).toEqual([])
      })

      it('a des toits que la 3D sait construire (rectangles)', () => {
        const roofs = project().document.elements.flatMap((e) => (e.type === 'roof' ? [e] : []))
        expect(roofs.length).toBeGreaterThan(0)
        expect(roofs.filter((roof) => !canConvertRoof(roof)).map((roof) => roof.name)).toEqual([])
      })

      it('monte les murs du dernier niveau jusqu’au toit (sans vide sous le toit en 3D)', () => {
        const { levels, elements } = project().document
        const top = levels![levels!.length - 1]
        const short = elements.flatMap((e) => (e.type === 'wall' && e.levelId === top.id && e.height !== top.height ? [e.name] : []))
        expect(short).toEqual([])
      })

      it('se convertit en scène', () => {
        const { scene } = fabricsToScene(project().document)
        expect(Object.keys(scene.nodes ?? scene).length).toBeGreaterThan(10)
      })
    })
  }

  it('studio : 400 × 600 cm hors tout, toit plat', () => {
    const { elements } = createExampleHouseProject('studio', NOW).document
    const width = elements.find((e) => e.type === 'dimension' && e.name === 'Largeur hors tout')
    const depth = elements.find((e) => e.type === 'dimension' && e.name === 'Profondeur hors tout')
    expect(width?.type === 'dimension' && width.points[2] - width.points[0]).toBe(4000)
    expect(depth?.type === 'dimension' && depth.points[3] - depth.points[1]).toBe(6000)
    expect(elements.filter((e) => e.type === 'roof').map((e) => e.type === 'roof' && e.shape)).toEqual(['flat'])
  })

  it('maison à toit à un pan : porche de 300 × 800 cm et toit en tôle à un pan', () => {
    const { elements } = createExampleHouseProject('shedHouse', NOW).document
    const roof = elements.find((e) => e.type === 'roof')
    expect(roof?.type === 'roof' && [roof.shape, roof.covering]).toEqual(['shed', 'steel'])
    expect(roomAreas('shedHouse')[0].map(([name]) => name)).toEqual(['Séjour-cuisine', 'Chambre 1', 'Salle d’eau', 'Chambre 2'])
  })

  it('maison avec garage : trois chambres, une voiture et une porte sectionnelle', () => {
    const { elements } = createExampleHouseProject('garageHouse', NOW).document
    const rooms = elements.flatMap((e) => (e.type === 'room' ? [e.name] : []))
    expect(rooms.filter((name) => name.startsWith('Chambre'))).toHaveLength(3)
    expect(rooms).toContain('Garage')
    expect(elements.filter((e) => e.type === 'furniture' && e.symbol === 'car')).toHaveLength(1)
    expect(elements.filter((e) => e.type === 'opening' && e.style === 'garageSectional')).toHaveLength(1)
  })

  it('maison moderne : deux niveaux, un escalier, un balcon à l’étage, une coupe', () => {
    const { elements, levels } = createExampleHouseProject('modernHouse', NOW).document
    expect(levels).toHaveLength(2)
    expect(elements.filter((e) => e.type === 'stair').map((e) => e.levelId)).toEqual([levels![0].id])
    expect(elements.find((e) => e.type === 'platform' && e.name === 'Balcon')?.levelId).toBe(levels![1].id)
    expect(elements.filter((e) => e.type === 'section')).toHaveLength(1)
  })
})
