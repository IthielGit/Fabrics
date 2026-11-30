/**
 * Générateur de plans d'essai reproductibles (M24, 24.4) : même graine = même plan. Sert aux tests par
 * propriétés et aux mesures de performance (24.5) sur 1 000, 5 000 et 10 000 éléments.
 *
 * Chaque niveau est une grille de pièces ; chaque côté de case est un mur (raccords à l'axe), chaque
 * case a une pièce tracée sur les faces intérieures, une porte sur son côté sud et une fenêtre sur son
 * côté ouest. Soit environ 5 éléments par case. Les dimensions varient avec la graine, au mm entier.
 */
import type { CanvasElement, FabricsDocument, Level } from '../../types/document'

const BASE = { rotation: 0, opacity: 1, locked: false, hidden: false, x: 0, y: 0 }
const THICKNESS = 200
const HEIGHT = 3000
/** Au-delà, un niveau de plus : un étage d'immeuble dépasse rarement 2 500 éléments. */
const MAX_ELEMENTS_PER_LEVEL = 2500

/** Générateur pseudo-aléatoire « mulberry32 » : rapide, sans dépendance, reproductible. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface GeneratedPlanOptions {
  seed: number
  /** Nombre d'éléments visé (le plan en a au moins autant). */
  elements: number
}

export function generatePlan({ seed, elements }: GeneratedPlanOptions): FabricsDocument {
  const random = seededRandom(seed)
  const between = (min: number, max: number) => min + Math.round(random() * (max - min) / 10) * 10
  const levelCount = Math.max(1, Math.ceil(elements / MAX_ELEMENTS_PER_LEVEL))
  const cellsPerLevel = Math.max(1, Math.ceil(elements / levelCount / 5))
  const nx = Math.max(1, Math.ceil(Math.sqrt(cellsPerLevel)))
  const ny = Math.max(1, Math.ceil(cellsPerLevel / nx))
  // Lignes de la grille (mêmes à chaque niveau, comme un immeuble).
  const xs = [0]
  for (let i = 0; i < nx; i++) xs.push(xs[i] + between(3000, 6000))
  const ys = [0]
  for (let j = 0; j < ny; j++) ys.push(ys[j] + between(3000, 5000))

  const levels: Level[] = Array.from({ length: levelCount }, (_, k) => ({
    id: `G${k}`,
    name: k === 0 ? 'Rez-de-chaussée' : `R+${k}`,
    elevation: k * HEIGHT,
    height: HEIGHT,
    slabThickness: 200,
  }))
  const out: CanvasElement[] = []
  for (const level of levels) {
    const p = `${level.id}-`
    const wall = (id: string, points: number[]) =>
      out.push({ ...BASE, id: `${p}${id}`, levelId: level.id, type: 'wall', name: '', points, thickness: THICKNESS, height: HEIGHT, fill: '#cccccc', material: 'masonry' })
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) wall(`h${i}_${j}`, [xs[i], ys[j], xs[i + 1], ys[j]])
    for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) wall(`v${i}_${j}`, [xs[i], ys[j], xs[i], ys[j + 1]])
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const half = THICKNESS / 2
        const [x0, x1, y0, y1] = [xs[i] + half, xs[i + 1] - half, ys[j] + half, ys[j + 1] - half]
        out.push({ ...BASE, id: `${p}r${i}_${j}`, levelId: level.id, type: 'room', name: `Pièce ${i + 1}-${j + 1}`, points: [x0, y0, x1, y0, x1, y1, x0, y1], fill: '#eef2ff', showLabel: true })
        const southLength = xs[i + 1] - xs[i]
        const westLength = ys[j + 1] - ys[j]
        out.push({
          ...BASE, id: `${p}d${i}_${j}`, levelId: level.id, type: 'opening', name: '', kind: 'door', wallId: `${p}h${i}_${j}`, segmentIndex: 0,
          offset: between(700, southLength - 700), width: 900, height: 2100, sillHeight: 0, hinge: 'start', side: 'left',
        })
        out.push({
          ...BASE, id: `${p}w${i}_${j}`, levelId: level.id, type: 'opening', name: '', kind: 'window', wallId: `${p}v${i}_${j}`, segmentIndex: 0,
          offset: between(800, westLength - 800), width: 1200, height: 1350, sillHeight: 900, hinge: 'start', side: 'left',
        })
      }
    }
  }
  return { version: 4, unit: 'mm', page: { width: Math.max(42000, xs[nx] + 4000), height: Math.max(29700, ys[ny] + 4000), background: '#ffffff' }, levels, elements: out }
}

/** Même plan déplacé de (dx, dy) : points absolus décalés, ouvertures inchangées (relatives à leur mur). */
export function translatePlan(document: FabricsDocument, dx: number, dy: number): FabricsDocument {
  return {
    ...document,
    elements: document.elements.map((el) =>
      'points' in el && Array.isArray(el.points) ? { ...el, points: el.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) } : el,
    ) as CanvasElement[],
  }
}

/** Même plan, éléments dans un autre ordre (mélange reproductible). */
export function shufflePlan(document: FabricsDocument, seed: number): FabricsDocument {
  const random = seededRandom(seed)
  const elements = [...document.elements]
  for (let i = elements.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[elements[i], elements[j]] = [elements[j], elements[i]]
  }
  return { ...document, elements }
}
