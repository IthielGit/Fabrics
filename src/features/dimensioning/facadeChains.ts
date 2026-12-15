import type { AxisElement, CanvasElement, DimensionChainSettings, FacadeChainKind, OpeningElement, WallElement } from '../../types/document'
import { toPoints } from '../geometry/polygon'
import type { Point } from '../geometry/viewport'
import { wallOutlines } from '../scene/wallOutlines'
import { formatCmValue } from '../units/format'
import { outerBoxDimensions, wallsOuterBox } from './clientDimensions'
import { openingFrame } from './openingLabels'
import type { AutoDimension } from './types'

/**
 * Cotes **Exécution** des façades d'un niveau (M10 ter lot B) : trois chaînes par côté du
 * bâtiment, au **nu brut** des murs (D38), de la plus proche à la plus éloignée :
 * 1. baies et trumeaux : bords des faces extérieures vues de ce côté et tableaux des ouvertures ; sous
 *    la largeur d'une baie, sa hauteur (« 80 » au-dessus, « 210 » en dessous, 2026-12-13) ;
 * 2. murs de refend et axes : axes des murs perpendiculaires à la façade, axes de construction ;
 * 3. longueur totale.
 * Une chaîne qui ne dirait rien de plus que la longueur totale n'est pas dessinée.
 *
 * Limite : seuls les murs horizontaux et verticaux du plan sont pris en compte (un mur en biais
 * n'entre dans aucune chaîne de façade ; la longueur totale l'englobe quand même).
 */
export interface FacadeChainOptions {
  /** Distance entre la face extérieure des murs et la 1re chaîne, en mm. */
  gap: number
  /** Écart entre deux chaînes, en mm. */
  step: number
}

export const DEFAULT_FACADE_OPTIONS: FacadeChainOptions = { gap: 800, step: 600 }

export type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

/** Écart d'alignement toléré pour un mur « horizontal » ou « vertical », en mm. */
const ALIGN_TOLERANCE = 0.5
/** Deux graduations plus proches que cela sont confondues, en mm. */
const TICK_MERGE = 1

/**
 * Repère local d'un côté : `u` le long de la façade (croissant comme x ou y), `v` vers l'extérieur.
 * Pour les côtés haut et gauche, l'extérieur est vers les x ou y décroissants.
 */
function toLocal(side: Side, p: Point): { u: number; v: number } {
  switch (side) {
    case 'top': return { u: p.x, v: -p.y }
    case 'bottom': return { u: p.x, v: p.y }
    case 'left': return { u: p.y, v: -p.x }
    case 'right': return { u: p.y, v: p.x }
  }
}

/** La façade est-elle horizontale (haut, bas) ? */
const horizontal = (side: Side) => side === 'top' || side === 'bottom'

/** Morceau de face extérieure tourné vers un côté. */
interface FacePiece {
  wallId: string
  segmentIndex: number
  u0: number
  u1: number
  /** Distance vers l'extérieur (plus grand = plus en avant). */
  v: number
}

/** Faces des murs parallèles au côté, tournées vers lui. */
function facePieces(walls: readonly WallElement[], side: Side): FacePiece[] {
  const pieces: FacePiece[] = []
  const outlines = wallOutlines(walls)
  for (const wall of walls) {
    const axis = toPoints(wall.points)
    // Faces du contour du moteur (U5c, A2), côté par côté.
    for (const outline of outlines.get(wall.id)?.sides ?? []) {
      const i = outline.index
      const a = toLocal(side, axis[i])
      const b = toLocal(side, axis[i + 1])
      if (Math.abs(a.v - b.v) > ALIGN_TOLERANCE || Math.abs(a.u - b.u) < ALIGN_TOLERANCE) continue
      for (const face of [outline.left, outline.right]) {
        const fa = toLocal(side, face[0])
        const fb = toLocal(side, face[1])
        if (fa.v <= a.v) continue // face tournée vers l'intérieur
        pieces.push({
          wallId: wall.id,
          segmentIndex: i,
          u0: Math.min(fa.u, fb.u),
          u1: Math.max(fa.u, fb.u),
          v: (fa.v + fb.v) / 2,
        })
      }
    }
  }
  return pieces
}

interface Visible {
  piece: FacePiece
  u0: number
  u1: number
}

/** Parties de faces réellement vues depuis le côté (la plus en avant gagne). */
function visibleFaces(pieces: readonly FacePiece[]): Visible[] {
  const cuts = [...new Set(pieces.flatMap((p) => [p.u0, p.u1]))].sort((a, b) => a - b)
  const result: Visible[] = []
  for (let k = 0; k + 1 < cuts.length; k++) {
    const u0 = cuts[k]
    const u1 = cuts[k + 1]
    if (u1 - u0 < TICK_MERGE) continue
    const middle = (u0 + u1) / 2
    let best: FacePiece | null = null
    for (const p of pieces) {
      if (p.u0 <= middle && middle <= p.u1 && (!best || p.v > best.v)) best = p
    }
    if (!best) continue
    const last = result[result.length - 1]
    if (last && last.piece === best && Math.abs(last.u1 - u0) < TICK_MERGE) last.u1 = u1
    else result.push({ piece: best, u0, u1 })
  }
  return result
}

/** Positions des tableaux (bords) d'une ouverture, le long de l'axe de son mur. */
function openingJambs(opening: OpeningElement, wall: WallElement): [Point, Point] | null {
  const frame = openingFrame(opening, wall)
  if (!frame) return null
  const { centre: c, direction: d } = frame
  const half = opening.width / 2
  return [
    { x: c.x - d.x * half, y: c.y - d.y * half },
    { x: c.x + d.x * half, y: c.y + d.y * half },
  ]
}

function mergeTicks(values: readonly number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b)
  const result: number[] = []
  for (const value of sorted) {
    if (result.length === 0 || value - result[result.length - 1] >= TICK_MERGE) result.push(value)
  }
  return result
}

/** Baie vue sur une façade : ses deux tableaux en coordonnée `u` et sa hauteur (mm). */
export interface OpeningSpan {
  u0: number
  u1: number
  height: number
}

/** Graduations des chaînes 1 et 2 d'un côté, en coordonnée `u`, bornées par l'emprise. */
export function facadeTicks(
  elements: readonly CanvasElement[],
  side: Side,
): { openings: number[]; walls: number[]; range: [number, number]; spans: OpeningSpan[] } | null {
  const visible = elements.filter((el) => !el.hidden)
  const walls = visible.filter((el): el is WallElement => el.type === 'wall')
  const box = wallsOuterBox(walls)
  if (!box) return null
  const range: [number, number] = horizontal(side) ? [box.minX, box.maxX] : [box.minY, box.maxY]
  const inRange = (u: number) => u > range[0] + TICK_MERGE && u < range[1] - TICK_MERGE

  // Chaîne 1 : bords des faces vues et tableaux des ouvertures posées sur ces faces.
  const seen = visibleFaces(facePieces(walls, side))
  const chain1 = seen.flatMap((s) => [s.u0, s.u1])
  const spans: OpeningSpan[] = []
  const wallById = new Map(walls.map((w) => [w.id, w]))
  for (const el of visible) {
    if (el.type !== 'opening') continue
    const wall = wallById.get(el.wallId)
    const jambs = wall && openingJambs(el, wall)
    if (!jambs) continue
    const onFace = jambs.map((jamb) => {
      const u = toLocal(side, jamb).u
      const seenHere = seen.some(
        (s) => s.piece.wallId === el.wallId && s.piece.segmentIndex === el.segmentIndex && s.u0 - TICK_MERGE <= u && u <= s.u1 + TICK_MERGE,
      )
      if (seenHere) chain1.push(u)
      return seenHere ? u : null
    })
    const [u0, u1] = onFace
    if (u0 !== null && u1 !== null) spans.push({ u0: Math.min(u0, u1), u1: Math.max(u0, u1), height: el.height })
  }

  // Chaîne 2 : axes des murs perpendiculaires à la façade (refends), axes de construction.
  const chain2: number[] = []
  for (const wall of walls) {
    const axis = toPoints(wall.points).map((p) => toLocal(side, p))
    for (let i = 0; i + 1 < axis.length; i++) {
      const a = axis[i]
      const b = axis[i + 1]
      if (Math.abs(a.u - b.u) > ALIGN_TOLERANCE || Math.abs(a.v - b.v) < ALIGN_TOLERANCE) continue
      // Un mur de façade (sur le bord de l'emprise) n'est pas un refend.
      if (a.u - wall.thickness < range[0] || a.u + wall.thickness > range[1]) continue
      chain2.push(a.u)
    }
  }
  for (const el of visible) {
    if (el.type !== 'axis') continue
    const [ax, ay, bx, by] = (el as AxisElement).points
    const a = toLocal(side, { x: ax, y: ay })
    const b = toLocal(side, { x: bx, y: by })
    if (Math.abs(a.u - b.u) <= ALIGN_TOLERANCE) chain2.push(a.u)
  }

  return {
    openings: mergeTicks([...range, ...chain1.filter(inRange)]),
    walls: mergeTicks([...range, ...chain2.filter(inRange)]),
    range,
    spans,
  }
}

/** Les cotes d'une chaîne : une par intervalle entre deux graduations consécutives. */
function chainDimensions(
  side: Side,
  ticks: readonly number[],
  edge: number,
  offset: number,
  idPrefix: string,
  /** Baies de la chaîne : l'intervalle qui en couvre une porte sa hauteur en note. */
  spans: readonly OpeningSpan[] = [],
): AutoDimension[] {
  const result: AutoDimension[] = []
  for (let k = 0; k + 1 < ticks.length; k++) {
    const [u0, u1] = [ticks[k], ticks[k + 1]]
    const points: [number, number, number, number] = horizontal(side)
      ? [u0, edge, u1, edge]
      : [edge, u0, edge, u1]
    const span = spans.find((s) => Math.abs(s.u0 - u0) <= TICK_MERGE && Math.abs(s.u1 - u1) <= TICK_MERGE)
    result.push({ id: `${idPrefix}-${k}`, points, offset, chainIndex: k, ...(span ? { note: formatCmValue(span.height) } : {}) })
  }
  return result
}

/**
 * Une chaîne de cotes posée sur une façade (M24 ter C1) : sa clé de réglage (`top-openings`…), sa
 * distance au nu extérieur (mm, décalage à la main compris) et son étendue le long de la façade.
 */
export interface PlacedChain {
  key: string
  side: Side
  kind: FacadeChainKind
  distance: number
  /** Décalage ajouté à la main (mm), déjà compris dans `distance`. */
  extra: number
  /** Étendue le long de la façade (x pour haut et bas, y pour gauche et droite), mm. */
  u0: number
  u1: number
  /** Coordonnée du nu extérieur de la façade (y pour haut et bas, x pour gauche et droite), mm. */
  edge: number
}

/** Clé de réglage d'une chaîne : façade puis chaîne (`top-openings`, `left-total`…). */
export const chainKey = (side: Side, kind: FacadeChainKind) => `${side}-${kind}`

/** Signe vers l'extérieur de chaque façade, comme `outerBoxDimensions` (haut, gauche : coordonnées décroissantes). */
export const OUTWARD: Record<Side, number> = { top: -1, right: 1, bottom: 1, left: -1 }

/**
 * Chaînes de cotes des façades, dans l'ordre (baies, murs et axes, total) et à leur place : une chaîne
 * masquée laisse sa place à la suivante ; un décalage saisi à la main éloigne ou rapproche sa ligne
 * sans couper la génération automatique (M24 ter C1).
 */
export function placedFacadeChains(
  elements: readonly CanvasElement[],
  options: FacadeChainOptions = DEFAULT_FACADE_OPTIONS,
  chains: DimensionChainSettings = {},
): { chain: PlacedChain; dimensions: AutoDimension[] }[] {
  const walls = elements.filter((el): el is WallElement => el.type === 'wall' && !el.hidden)
  const box = wallsOuterBox(walls)
  if (!box) return []
  const hidden = new Set(chains.hidden ?? [])
  const result: { chain: PlacedChain; dimensions: AutoDimension[] }[] = []
  // Signe du décalage de `AutoDimension`, comme `outerBoxDimensions` (haut, droite : négatif).
  const outward: Record<Side, number> = { top: -1, right: -1, bottom: 1, left: 1 }
  const edge: Record<Side, number> = { top: box.minY, right: box.maxX, bottom: box.maxY, left: box.minX }
  const along = (side: Side) => (horizontal(side) ? [box.minX, box.maxX] : [box.minY, box.maxY])
  for (const side of SIDES) {
    const ticks = facadeTicks(elements, side)
    if (!ticks) continue
    let distance = options.gap
    const place = (kind: FacadeChainKind, u0: number, u1: number): PlacedChain => {
      const extra = chains.offsets?.[chainKey(side, kind)] ?? 0
      // Jamais sur le mur : au moins un quart de l'écart normal devant la façade.
      return { key: chainKey(side, kind), side, kind, distance: Math.max(options.gap / 4, distance + extra), extra, u0, u1, edge: edge[side] }
    }
    for (const [name, list] of [['openings', ticks.openings], ['walls', ticks.walls]] as const) {
      if (list.length <= 2) continue // rien de plus que la longueur totale
      if (hidden.has(name)) continue
      const spans = name === 'openings' ? ticks.spans : []
      const chain = place(name, list[0], list[list.length - 1])
      result.push({ chain, dimensions: chainDimensions(side, list, edge[side], outward[side] * chain.distance, `facade-${side}-${name}`, spans) })
      distance += options.step
    }
    if (hidden.has('total')) continue
    const [u0, u1] = along(side)
    const chain = place('total', u0, u1)
    const total = outerBoxDimensions(box, chain.distance, `facade-total`).find((d) => d.id.endsWith(side))
    if (total) result.push({ chain, dimensions: [total] })
  }
  return result
}

export function facadeChains(
  elements: readonly CanvasElement[],
  options: FacadeChainOptions = DEFAULT_FACADE_OPTIONS,
  chains: DimensionChainSettings = {},
): AutoDimension[] {
  return placedFacadeChains(elements, options, chains).flatMap((c) => c.dimensions)
}
