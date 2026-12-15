/**
 * Unités de Fabrics : la seule mise en forme et la seule lecture des longueurs, surfaces et volumes
 * (M24 bis, U4). L'application (`src/features/units/format.ts` la réexporte), l'éditeur 2D/3D et les
 * exports passent tous par ici ; la garde `check:unified` (1) refuse toute mise en forme écrite à la main.
 * Convention (choix de l'utilisateur du 2026-12-05, remplace les mm entiers) :
 * - longueurs : centimètres, une décimale au besoin (`280 cm`, `280,5 cm`) ;
 * - surfaces : mètres carrés, 2 décimales (`12,40 m²`) dans les tableaux, exports et DQE ; une décimale
 *   (`12,4 m²`) sur les étiquettes du plan et dans les panneaux de pièce (M24 ter B1, choix de
 *   l'utilisateur du 2026-12-14 : deux décimales sur un plan coté au cm sont une fausse précision) ;
 * - volumes (plus tard) : mètres cubes.
 * Le stockage reste en mm / mm². Le centimètre et le mètre ne servent qu'à la saisie (`parseLength`).
 * Exception (M18, D79) : la scène des projets Plan est en mètres ; `mmToM` / `mToMm` sont les
 * seules conversions entre elle et Fabrics.
 */
const MM_PER_M = 1000
const MM_PER_CM = 10
const MM2_PER_M2 = 1_000_000
const MM3_PER_M3 = 1_000_000_000

/** m → mm. Arrondi au millionième de mm : efface les écarts de virgule flottante (`0.1 * 3`), et
 * l'aller-retour avec `mmToM` rend exactement la valeur de départ (scène en m, M18, ADR 0001). */
/** Unité d'un nombre tapé sans unité (CLAUDE.md : « un nombre saisi sans unité est en cm »). */
export const LENGTH_INPUT_UNIT = 'cm'

/** Mètres (scène) → millimètres. */
export function mToMm(m: number): number {
  const mm = Math.round(m * MM_PER_M * 1e6) / 1e6
  return mm === 0 ? 0 : mm
}

/** mm → m (scène, M18). */
export function mmToM(mm: number): number {
  return mm / MM_PER_M
}

export function cmToMm(cm: number): number {
  return Math.round(cm * MM_PER_CM * 1e6) / 1e6
}

/** mm → cm. */
export function mmToCm(mm: number): number {
  return mm / MM_PER_CM
}

/** Surface en mm² → m². */
export function mm2ToM2(mm2: number): number {
  return mm2 / MM2_PER_M2
}

/** Volume en mm³ → m³. */
export function mm3ToM3(mm3: number): number {
  return mm3 / MM3_PER_M3
}

/** Nombre à la française : virgule décimale, nombre de décimales fixe. `-0,00` devient `0,00`. */
export function formatDecimal(value: number, decimals: number = 2): string {
  const text = value.toFixed(decimals)
  const normalized = Number(text) === 0 ? (0).toFixed(decimals) : text
  return normalized.replace('.', ',')
}

/**
 * Valeur d'une longueur en cm, sans unité : arrondie au mm (une décimale), sans `,0` inutile.
 * `2800` → `280`, `2805` → `280,5`. Sert aux champs de saisie et aux cotes.
 */
export function formatCmValue(mm: number): string {
  const tenths = Math.round(mm)
  const text = tenths % 10 === 0 ? formatDecimal(tenths / 10, 0) : formatDecimal(tenths / 10, 1)
  return text === '-0' ? '0' : text
}

/** Longueur en mm affichée en centimètres : `280 cm`, `280,5 cm`. */
export function formatLength(mm: number): string {
  return `${formatCmValue(mm)} cm`
}

/** Deux longueurs en mm (largeur × profondeur) : `120 × 80 cm`, `120,5 × 80 cm`. */
export function formatLengthPair(first: number, second: number): string {
  return `${formatCmValue(first)} × ${formatLength(second)}`
}

/** Surface en mm² affichée en mètres carrés : `12,40 m²`. */
export function formatArea(mm2: number): string {
  return `${formatDecimal(mm2ToM2(mm2))} m²`
}

/** Décimales des surfaces écrites sur les étiquettes du plan et dans les panneaux de pièce (B1). */
export const AREA_LABEL_DECIMALS = 1

/** Surface en mm² arrondie au dixième de m², pour une étiquette du plan : `12,4 m²` (B1). */
export function formatAreaShort(mm2: number): string {
  return `${formatDecimal(mm2ToM2(mm2), AREA_LABEL_DECIMALS)} m²`
}

/** Volume en mm³ affiché en mètres cubes : `1,35 m³`. */
export function formatVolume(mm3: number): string {
  return `${formatDecimal(mm3ToM3(mm3))} m³`
}

/** Longueur de la scène (en m) affichée en centimètres : `280 cm`, `280,5 cm`. */
export function formatSceneLength(m: number): string {
  return formatLength(mToMm(m))
}

/** Surface de la scène (en m²) affichée en mètres carrés : `12,40 m²`. */
export function formatSceneArea(m2: number): string {
  return `${formatDecimal(m2)} m²`
}

/** Surface de la scène (en m²) au dixième, pour une étiquette du plan : `12,4 m²` (B1). */
export function formatSceneAreaShort(m2: number): string {
  return `${formatDecimal(m2, AREA_LABEL_DECIMALS)} m²`
}

/** Volume de la scène (en m³) affiché en mètres cubes : `1,35 m³`. */
export function formatSceneVolume(m3: number): string {
  return `${formatDecimal(m3)} m³`
}

/** Longueur saisie (`280`, `280,5 cm`, `2,8 m`…) rendue en mètres pour la scène, ou `null`. */
export function parseSceneLengthInput(text: string): number | null {
  const mm = parseLengthInput(text)
  return mm === null ? null : mmToM(mm)
}

/**
 * Lit une longueur saisie dans un champ et la renvoie en mm : signe et zéro permis (altitudes).
 * Accepte `280`, `-15`, `280,5 cm`, `2800 mm`, `2,8 m`. Sans unité, on suppose des centimètres.
 * Renvoie `null` si le texte n'est pas une longueur.
 */
export function parseLengthInput(text: string): number | null {
  const match = text
    .trim()
    .toLowerCase()
    .match(/^([+-]?\d*(?:[.,]\d+)?)\s*(mm|cm|m)?$/)
  const digits = match?.[1]
  if (!match || !digits || !/\d/.test(digits)) return null
  const value = Number(digits.replace(',', '.'))
  if (!Number.isFinite(value)) return null
  switch (match[2]) {
    case 'm':
      return mToMm(value)
    case 'mm':
      return value
    default:
      return cmToMm(value)
  }
}

/**
 * Lit une longueur saisie par l'utilisateur et la renvoie en mm.
 * Accepte `350`, `350 cm`, `3500 mm`, `3,5 m`. Sans unité, on suppose des centimètres.
 * Renvoie `null` si le texte n'est pas une longueur strictement positive.
 */
export function parseLength(text: string): number | null {
  if (/^\s*[+-]/.test(text)) return null
  const value = parseLengthInput(text)
  return value !== null && value > 0 ? value : null
}
