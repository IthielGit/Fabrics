import type { AutoLabel } from './types'

/**
 * Mise en page des textes des cotes automatiques (M10 ter lot B) : éviter que chiffres et
 * étiquettes se chevauchent. Calculs purs, partagés par l'écran et le PDF.
 */

/** Largeur moyenne d'un caractère, en multiples de la hauteur du texte (police sans empattement). */
export const CHAR_WIDTH_EM = 0.56
/** Hauteur d'une ligne d'étiquette, en multiples de la hauteur du texte. */
export const LINE_HEIGHT_EM = 1.25

/** Largeur estimée d'un texte d'une ligne, en mm. */
export function textWidth(text: string, fontMm: number): number {
  return text.length * CHAR_WIDTH_EM * fontMm
}

/**
 * Où écrire le chiffre d'une cote :
 * - `above` : au-dessus de la ligne, au milieu (il tient entre les deux traits) ;
 * - `above2` : au-dessus, un rang plus haut ; `below` : sous la ligne. Une petite cote (épaisseur
 *   de mur, trumeau étroit) prend l'un ou l'autre selon son rang dans la chaîne : deux petites
 *   cotes voisines ne se touchent pas, et le chiffre ne recouvre plus la ligne ni les traits.
 */
export type DimensionTextRow = 'above' | 'above2' | 'below'

export function dimensionTextRow(length: number, text: string, fontMm: number, chainIndex = 0): DimensionTextRow {
  if (textWidth(text, fontMm) + fontMm * 0.6 <= length) return 'above'
  return chainIndex % 2 === 0 ? 'above2' : 'below'
}

export interface LabelBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * Première ligne d'une étiquette (nom de la pièce, en gras) : 1,4 fois la hauteur des cotes, la taille à
 * laquelle le PDF l'imprime (10 pt en gras contre 7 pt, `export/printedText.ts`), M20 20.2.
 */
export const LABEL_TITLE_EM = 1.4
/** Un texte en gras est environ 15 % plus large. */
export const BOLD_WIDTH = 1.15

/** Écart entre deux lignes d'un titre coupé en deux, en multiples de la taille du titre. */
const TITLE_LINE_EM = 1.1

/** Mise en forme d'une étiquette : lignes du titre (nom de la pièce) et taille du titre. */
export interface LabelStyle {
  /** Étiquette sans titre (repère d'une ouverture). */
  plain?: boolean
  /** Nombre de lignes du titre (nom coupé en deux dans une petite pièce) ; 1 par défaut. */
  titleLines?: number
  /** Taille du titre, en multiples de la hauteur des cotes ; `LABEL_TITLE_EM` par défaut. */
  titleEm?: number
}

/** Une ligne d'étiquette : taille, gras, et ligne de base par rapport au centre de l'étiquette (mm). */
export interface LabelRow {
  size: number
  bold: boolean
  dy: number
}

/**
 * Lignes d'une étiquette et leur encombrement (mm) : le titre en gras agrandi (sur une ou deux lignes),
 * puis les autres lignes à la taille des cotes ; une étiquette `plain`, toutes à la taille des cotes.
 */
export function labelRows(lines: readonly string[], fontMm: number, style: LabelStyle = {}): { rows: LabelRow[]; width: number; height: number } {
  const plain = style.plain ?? false
  const titleCount = plain ? 0 : Math.min(lines.length, Math.max(1, style.titleLines ?? 1))
  const title = fontMm * (style.titleEm ?? LABEL_TITLE_EM)
  const step = fontMm * LINE_HEIGHT_EM
  const offsets: number[] = []
  let cursor = 0
  lines.forEach((_line, index) => {
    if (index > 0) cursor += index < titleCount ? title * TITLE_LINE_EM : step
    offsets.push(cursor)
  })
  const first = plain ? fontMm : title
  const height = lines.length === 0 ? 0 : plain ? lines.length * step : first + cursor
  const top = -height / 2
  const rows = lines.map((_line, index) => {
    const isTitle = index < titleCount
    return { size: isTitle ? title : fontMm, bold: isTitle, dy: top + first * 0.8 + offsets[index] }
  })
  const widths = lines.map((line, index) => textWidth(line, rows[index].size) * (rows[index].bold ? BOLD_WIDTH : 1))
  return { rows, width: Math.max(0, ...widths), height }
}

/** Mise en forme d'une étiquette des cotes automatiques. */
export function styleOf(label: Pick<AutoLabel, 'id' | 'titleLines' | 'titleEm'>): LabelStyle {
  return { plain: isPlainLabel(label.id), titleLines: label.titleLines, titleEm: label.titleEm }
}

/**
 * Étiquette qui évite les murs : escalier et trémie, posés sans regarder les murs (2026-12-13). Un nom de
 * pièce reste dans sa pièce ; un repère d'ouverture, contre son mur.
 */
export function avoidsWalls(id: string): boolean {
  return id.startsWith('stair-') || id.startsWith('void-')
}

/**
 * Étiquette sans titre (toutes ses lignes à la taille des cotes, sans gras) : repère d'une ouverture,
 * comme « PP: 90 x 210 » sur la référence de l'utilisateur (2026-12-13).
 */
export function isPlainLabel(id: string): boolean {
  return id.startsWith('opening-')
}

/**
 * Rectangle occupé par une étiquette centrée en (x, y), en mm (titre en gras agrandi compris, sauf
 * étiquette `plain`) ; tournée de `angle` degrés, le rectangle qui l'englobe.
 */
export function labelBox(lines: readonly string[], x: number, y: number, fontMm: number, angle = 0, style: LabelStyle = {}): LabelBox {
  const rows = labelRows(lines, fontMm, style)
  const width = rows.width + fontMm * 0.4
  const height = rows.height + fontMm * 0.2
  const a = (angle * Math.PI) / 180
  const w = Math.abs(width * Math.cos(a)) + Math.abs(height * Math.sin(a))
  const h = Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a))
  return { minX: x - w / 2, minY: y - h / 2, maxX: x + w / 2, maxY: y + h / 2 }
}

/** Coupe un nom en deux lignes de longueurs proches, entre deux mots ; `null` s'il n'a qu'un mot. */
export function splitTitle(name: string): [string, string] | null {
  const words = name.split(' ').filter(Boolean)
  if (words.length < 2) return null
  let best: [string, string] | null = null
  for (let cut = 1; cut < words.length; cut++) {
    const pair: [string, string] = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
    if (!best || Math.max(...pair.map((p) => p.length)) < Math.max(...best.map((p) => p.length))) best = pair
  }
  return best
}

/**
 * Nom d'une petite pièce ajusté à sa pièce (2026-12-13) : s'il dépasse, il passe sur deux lignes, puis
 * en plus petit (jusqu'à la taille des cotes), pour rester entre les murs. Les autres étiquettes, et
 * celles qui tiennent, ne changent pas.
 */
export function fitRoomLabel(label: AutoLabel, fontMm: number): AutoLabel {
  if (!label.id.startsWith('room-') || !label.bounds || label.lines.length === 0) return label
  const margin = fontMm * 0.6
  const room = { width: label.bounds.maxX - label.bounds.minX - margin * 2, height: label.bounds.maxY - label.bounds.minY - margin * 2 }
  const [name, ...others] = label.lines
  const split = splitTitle(name)
  const variants: AutoLabel[] = []
  for (const titleEm of [LABEL_TITLE_EM, 1.2, 1]) {
    variants.push({ ...label, titleEm, titleLines: 1, lines: [name, ...others] })
    if (split) variants.push({ ...label, titleEm, titleLines: 2, lines: [...split, ...others] })
  }
  let best = label
  let bestExcess = Infinity
  for (const variant of variants) {
    const { width, height } = labelRows(variant.lines, fontMm, styleOf(variant))
    const excess = Math.max(0, width - room.width) + Math.max(0, height - room.height)
    if (excess === 0) return variant.titleEm === LABEL_TITLE_EM && variant.titleLines === 1 ? label : variant
    if (excess < bestExcess) {
      best = variant
      bestExcess = excess
    }
  }
  return best
}

function overlapArea(a: LabelBox, b: LabelBox): number {
  const w = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)
  const h = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY)
  return w > 0 && h > 0 ? w * h : 0
}

/** Hauteur du texte d'une cote : ligne de base au-dessus de la ligne de cote, par rang (voir `dimensionTextRow`). */
export const ROW_LIFT_EM = { above: 0.35, above2: 1.55, below: -1.15 } as const

/** Part d'un rectangle qui sort de `bounds` (en mm²) ; 0 si `bounds` est absent. */
function outsideArea(box: LabelBox, bounds: LabelBox | undefined): number {
  if (!bounds) return 0
  const area = (box.maxX - box.minX) * (box.maxY - box.minY)
  return area - overlapArea(box, bounds)
}

/**
 * Place les étiquettes dans l'ordre donné (les premières sont prioritaires) en évitant les
 * étiquettes déjà placées et les `obstacles` (lignes et chiffres des cotes). Chaque étiquette essaie
 * son emplacement préféré, ses `alternatives`, puis des positions de plus en plus éloignées (d'abord
 * à la verticale, puis en diagonale et à l'horizontale) ; elle prend la première position libre qui
 * reste dans ses `bounds`, sinon celle qui gêne le moins. Les étiquettes gardent leur texte.
 */
/** Poids d'un texte ou d'un mur touché face à un trait fin traversé, à surface égale (2026-12-13). */
const TEXT_WEIGHT = 10

export function placeLabels(
  labels: readonly AutoLabel[],
  fontMm: number,
  obstacles: readonly LabelBox[] = [],
  /** Murs : évités par les étiquettes d'escaliers et de trémies (`avoidsWalls`). */
  walls: readonly LabelBox[] = [],
  /** Textes déjà écrits (chiffres des cotes) : les toucher coûte bien plus que croiser un trait. */
  texts: readonly LabelBox[] = [],
): AutoLabel[] {
  const placed: LabelBox[] = [...texts]
  const step = fontMm * 1.5
  const ring = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((r) =>
    [
      [0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r],
    ].map(([dx, dy]) => ({ dx: dx * step, dy: dy * step })),
  )
  return labels.map((label) => {
    const candidates = [
      { x: label.x, y: label.y },
      ...(label.alternatives ?? []),
      ...ring.map(({ dx, dy }) => ({ x: label.x + dx, y: label.y + dy })),
    ]
    let best = candidates[0]
    let bestScore = Infinity
    for (const [index, candidate] of candidates.entries()) {
      const box = labelBox(label.lines, candidate.x, candidate.y, fontMm, label.angle, styleOf(label))
      const area = (list: readonly LabelBox[]) => list.reduce((sum, other) => sum + overlapArea(box, other), 0)
      // Un mur (plein noir) coûte autant qu'un texte, pour un escalier ou une trémie (voir `avoidsWalls`).
      const wallHits = avoidsWalls(label.id) ? area(walls) : 0
      const hits = (area(placed) + wallHits) * TEXT_WEIGHT + area(obstacles)
      const out = outsideArea(box, label.bounds)
      // Une sortie de la pièce pèse plus lourd qu'un léger chevauchement ; l'éloignement départage.
      const score = hits + out * 2 + index
      if (score < bestScore) {
        best = candidate
        bestScore = score
      }
      if (hits === 0 && out === 0) break
    }
    placed.push(labelBox(label.lines, best.x, best.y, fontMm, label.angle, styleOf(label)))
    const { alternatives: _alternatives, bounds: _bounds, ...rest } = label
    void _alternatives
    void _bounds
    return { ...rest, x: best.x, y: best.y }
  })
}
