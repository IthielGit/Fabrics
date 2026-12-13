import type { DrawLine, DrawText, PlanOverlay } from '../building/views/drawing'
import { dimensionGeometry } from '../geometry/dimension'
import { formatCmValue } from '../units/format'
import { avoidsWalls, dimensionTextRow, fitRoomLabel, isPlainLabel, type LabelBox, labelBox, labelRows, placeLabels, ROW_LIFT_EM, styleOf, textWidth } from './layout'
import type { AutoAnnotations } from './types'
import { boxesOverlap, textBox, type TextBox } from './conflicts'

/**
 * Cotes automatiques en traits et textes de dessin (planche et PDF des vues), en coordonnées du
 * plan. Même géométrie que les cotes de l'éditeur (`dimensionGeometry`) : ligne de cote, lignes
 * d'attache qui ne touchent pas l'objet, traits obliques, longueur en mm entiers sans unité.
 * Les tailles (traits obliques, écarts) suivent la hauteur des textes, donc l'échelle du papier.
 * Même mise en page qu'à l'écran : aucun chiffre sur un autre ni sur un trait quand une place libre existe,
 * étiquettes écartées (`layout.ts`).
 */

/** Un trait de cote, pour vérifier qu'un chiffre ne tombe pas dessus. `owner` : cote à laquelle il appartient. */
interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
  owner: number
  /** Ligne de cote ou trait oblique : un chiffre de la même cote peut la frôler (lignes d'attache : non). */
  own: boolean
}

/** Vrai si le segment traverse le cadre (découpage de Liang-Barsky). */
function segmentHitsBox(seg: Segment, box: TextBox): boolean {
  let t0 = 0
  let t1 = 1
  const dx = seg.x2 - seg.x1
  const dy = seg.y2 - seg.y1
  const clip = (p: number, q: number) => {
    if (p === 0) return q > 0
    const r = q / p
    if (p < 0) {
      if (r > t1) return false
      if (r > t0) t0 = r
    } else {
      if (r < t0) return false
      if (r < t1) t1 = r
    }
    return true
  }
  return (
    clip(-dx, seg.x1 - box.x0) && clip(dx, box.x1 - seg.x1) && clip(-dy, seg.y1 - box.y0) && clip(dy, box.y1 - seg.y1) && t0 < t1
  )
}

type Row = keyof typeof ROW_LIFT_EM

/** Rangs d'une chaîne retournée : l'image de `ROW_LIFT_EM` de l'autre côté de la ligne (le texte monte depuis sa ligne de base). */
const FLIPPED_LIFT_EM: Record<Row, number> = { above: ROW_LIFT_EM.below, above2: ROW_LIFT_EM.below - 1.2, below: ROW_LIFT_EM.above }

export function annotationGraphics(annotations: AutoAnnotations, fontMm: number): PlanOverlay {
  const lines: DrawLine[] = []
  const texts: DrawText[] = []
  const tick = fontMm * 0.6
  const extensionGap = fontMm * 0.5
  const placed: TextBox[] = []
  const segments: Segment[] = []
  // Noms des petites pièces ajustés à leur pièce avant d'être placés (2026-12-13).
  const labels = annotations.labels.map((label) => fitRoomLabel(label, fontMm))

  // 1. Traits de toutes les cotes d'abord : un chiffre placé ensuite les évite tous, ceux des autres chaînes compris.
  const geometries = annotations.dimensions.map((dimension, owner) => {
    const geometry = dimensionGeometry(dimension.points, dimension.offset)
    if (!geometry) return null
    const { line, extensions, direction, normal } = geometry
    const push = (x1: number, y1: number, x2: number, y2: number, own: boolean, draw: DrawLine) => {
      lines.push(draw)
      segments.push({ x1, y1, x2, y2, owner, own })
    }
    push(line[0].x, line[0].y, line[1].x, line[1].y, true, { x1: line[0].x, y1: line[0].y, x2: line[1].x, y2: line[1].y, weight: 'hair', category: 'dimensions' })
    const gap = Math.min(extensionGap, Math.abs(dimension.offset) / 2) * (dimension.offset < 0 ? -1 : 1)
    for (const [from, to] of extensions) {
      if (Math.abs(dimension.offset) < 1) continue // chaîne intérieure : la ligne passe sur les murs
      const x1 = from.x + normal.x * gap
      const y1 = from.y + normal.y * gap
      push(x1, y1, to.x, to.y, false, { x1, y1, x2: to.x, y2: to.y, weight: 'hair', category: 'dimensions' })
    }
    const t = { x: ((direction.x + normal.x) / Math.SQRT2) * tick, y: ((direction.y + normal.y) / Math.SQRT2) * tick }
    for (const p of line) push(p.x - t.x, p.y - t.y, p.x + t.x, p.y + t.y, true, { x1: p.x - t.x, y1: p.y - t.y, x2: p.x + t.x, y2: p.y + t.y, category: 'dimensions' })
    return geometry
  })

  // Cotes des façades (`facade-…`) : chiffres à l'extérieur, hauteurs des baies du côté du bâtiment. En bas
  // et à droite du plan, « au-dessus » (sens de lecture) regarde le bâtiment : toutes les chaînes de ce
  // côté sont retournées, pour que leurs chiffres ne se rencontrent pas.
  const flipped = annotations.dimensions.map((dimension, owner) => {
    const geometry = geometries[owner]
    if (!geometry || !dimension.id.startsWith('facade-')) return false
    const a = (geometry.textAngle * Math.PI) / 180
    const sign = dimension.offset < 0 ? 1 : -1 // côté du bâtiment : à l'opposé du décalage
    return Math.sin(a) * geometry.normal.x * sign - Math.cos(a) * geometry.normal.y * sign > 0
  })

  // Texte d'une cote sur un rang (au-dessus, plus haut, en dessous), décalé de `shift` le long de la cote.
  const textAt = (owner: number, row: Row, shift: number, text: string): DrawText | null => {
    const geometry = geometries[owner]
    if (!geometry) return null
    const { center, textAngle, direction } = geometry
    const a = (textAngle * Math.PI) / 180
    const lift = fontMm * (flipped[owner] ? FLIPPED_LIFT_EM : ROW_LIFT_EM)[row]
    const dimension = annotations.dimensions[owner]
    return {
      x: center.x + direction.x * shift + Math.sin(a) * lift,
      y: center.y + direction.y * shift - Math.cos(a) * lift,
      text,
      size: fontMm,
      anchor: 'middle',
      category: 'dimensions',
      // Cotes intérieures des pièces (« room-… ») : teinte `inner`, en bleu dans l'éditeur.
      ...(dimension.id.startsWith('room-') ? { tone: 'inner' as const } : {}),
      ...(textAngle !== 0 ? { angle: textAngle } : {}),
    }
  }
  // Gêne d'un texte : textes déjà placés (lourd), puis traits traversés (sauf la ligne de sa propre cote).
  const clash = (owner: number, text: DrawText): number => {
    const box = textBox(text)
    const overlaps = placed.filter((other) => boxesOverlap(box, other)).length
    const crossed = segments.filter((seg) => !(seg.own && seg.owner === owner) && segmentHitsBox(seg, box)).length
    return overlaps * 10 + crossed
  }
  const place = (text: DrawText) => {
    placed.push(textBox(text))
    texts.push(text)
  }

  // 2. Hauteurs des baies (sous la ligne, en face du chiffre) : leur place est fixe, on les pose en premier.
  // Si un trait d'une autre chaîne passe au milieu, la note glisse sur le côté, toujours sous la baie.
  annotations.dimensions.forEach((dimension, owner) => {
    const geometry = geometries[owner]
    if (!dimension.note || !geometry) return
    const room = geometry.length / 2 - textWidth(dimension.note, fontMm) / 2
    const step = textWidth(dimension.note, fontMm) / 2 + tick
    const shifts = [0, -step, step].filter((shift) => Math.abs(shift) <= Math.max(0, room))
    const notes = shifts.map((shift) => textAt(owner, 'below', shift, dimension.note!)).filter((t): t is DrawText => t !== null)
    const note = notes.find((t) => clash(owner, t) === 0) ?? notes[0]
    if (note) place({ ...note, tone: 'mark' })
  })

  // Traits des cotes, que les étiquettes évitent (un fin rectangle le long de chaque ligne de cote).
  const thin = fontMm * 0.25
  const obstacles: LabelBox[] = segments
    .filter((seg) => seg.own)
    .map((seg) => ({
      minX: Math.min(seg.x1, seg.x2) - thin,
      maxX: Math.max(seg.x1, seg.x2) + thin,
      minY: Math.min(seg.y1, seg.y2) - thin,
      maxY: Math.max(seg.y1, seg.y2) + thin,
    }))
  const asLabelBox = (box: TextBox): LabelBox => ({ minX: box.x0, minY: box.y0, maxX: box.x1, maxY: box.y1 })

  // Étiquettes d'escaliers et de trémies avant les chiffres (2026-12-13) : elles ont peu de place près de
  // leur escalier, les chiffres des cotes intérieures peuvent glisser ; elles évitent aussi les murs.
  const first = labels.filter((label) => avoidsWalls(label.id))
  const early = placeLabels(first, fontMm, obstacles, annotations.obstacles, placed.map(asLabelBox))
  for (const label of early) {
    const box = labelBox(label.lines, label.x, label.y, fontMm, label.angle, styleOf(label))
    placed.push({ x0: box.minX, y0: box.minY, x1: box.maxX, y1: box.maxY })
  }

  // 3. Chiffres : ceux qui tiennent entre leurs traits d'abord (ils gardent le milieu), puis les petits.
  // Chaque chiffre essaie le milieu, les autres rangs, puis à côté de la cote (au-delà d'un trait
  // oblique) ; il prend la première place libre, sinon la moins gênée (M20 20.2, 2026-12-13).
  const order = annotations.dimensions
    .map((dimension, owner) => ({ dimension, owner, geometry: geometries[owner] }))
    .filter((entry) => entry.geometry)
    .map((entry) => {
      const value = formatCmValue(entry.geometry!.length)
      const natural = dimensionTextRow(entry.geometry!.length, value, fontMm, entry.dimension.chainIndex ?? 0)
      return { ...entry, value, natural, fits: natural === 'above' }
    })
    .sort((a, b) => Number(b.fits) - Number(a.fits))
  for (const { dimension, owner, geometry, value, natural, fits } of order) {
    const rows: Row[] = (['above', 'above2', 'below'] as const).filter((row) => !(dimension.note && row === 'below'))
    const outside = geometry!.length / 2 + textWidth(value, fontMm) / 2 + tick
    const first: Row = dimension.note && natural === 'below' ? 'above2' : natural
    // Glissement le long de la cote, sans sortir de ses traits (une ligne d'attache passe au milieu).
    const slide = textWidth(value, fontMm) / 2 + tick
    const inside = (geometry!.length - textWidth(value, fontMm)) / 2 - tick
    const slides: [Row, number][] = slide <= inside ? [['above', -slide], ['above', slide]] : []
    const candidates: [Row, number][] = fits
      ? [['above', 0], ...slides, ...rows.filter((r) => r !== 'above').map((r): [Row, number] => [r, 0]), ['above', -outside], ['above', outside]]
      : [[first, 0], ['above', -outside], ['above', outside], ...rows.filter((r) => r !== first).map((r): [Row, number] => [r, 0])]
    let best: DrawText | null = null
    let bestScore = Infinity
    for (const [row, shift] of candidates) {
      const text = textAt(owner, row, shift, value)
      if (!text) continue
      const score = clash(owner, text)
      if (score < bestScore) {
        best = text
        bestScore = score
      }
      if (score === 0) break
    }
    if (best) place(best)
  }

  // Les autres étiquettes évitent les lignes de cote et les chiffres à leur place réelle.
  const rest = labels.filter((label) => !avoidsWalls(label.id))
  const late = placeLabels(rest, fontMm, obstacles, annotations.obstacles, placed.map(asLabelBox))
  for (const label of [...early, ...late]) {
    // Nom de la pièce en gras, 1,4 fois plus grand (taille imprimée, M20 20.2), puis les autres lignes.
    // Repère d'une ouverture : toutes les lignes à la taille des cotes, sans gras, le long du mur.
    // Nom d'une petite pièce : sur deux lignes ou plus petit (`fitRoomLabel`).
    const plain = isPlainLabel(label.id)
    const { rows } = labelRows(label.lines, fontMm, styleOf(label))
    // Noms de pièces dans « Pièces », repères des portes, fenêtres, escaliers… dans « Repères » (M20 20.5).
    // Masque blanc sous les noms de pièces seulement (il cache le mobilier dessous) : les repères sont
    // posés contre les murs, un masque mordrait sur leur trait.
    const category = label.id.startsWith('room-') ? 'rooms' : 'marks'
    const mask = category === 'rooms'
    const angle = label.angle ?? 0
    const r = (angle * Math.PI) / 180
    label.lines.forEach((text, index) => {
      // Décalage de la ligne dans le repère de l'étiquette, tourné avec elle.
      const { dy, size, bold } = rows[index]
      texts.push({
        x: label.x - Math.sin(r) * dy,
        y: label.y + Math.cos(r) * dy,
        text,
        size,
        anchor: 'middle',
        bold,
        category,
        ...(plain ? { tone: 'mark' as const } : {}),
        ...(angle !== 0 ? { angle } : {}),
        ...(mask ? { mask } : {}),
      })
    })
  }
  return { lines, texts }
}
