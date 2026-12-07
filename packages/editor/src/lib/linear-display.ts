// Champs de longueur de l'éditeur : la scène stocke des mètres, l'utilisateur voit et tape des
// centimètres (M24 bis, U4 : plus de mètres, de mm ni de pieds). Les autres champs (°, %, …) restent
// dans leur unité.
const CM_PER_M = 100
/** Le cm garde une décimale (au mm près). */
const CM_FRACTION_DIGITS = 1

export function getLinearDisplay(unit: string, precision: number, step: number) {
  const isLength = unit === 'm'
  // Un champ plus fin que le mm garde ses chiffres en plus (précision 4 en m → 0,1 mm).
  const displayPrecision = isLength ? Math.max(CM_FRACTION_DIGITS, precision - 2) : precision
  const toDisplay = (stored: number) => (isLength ? stored * CM_PER_M : stored)
  const toStored = (display: number) => (isLength ? display / CM_PER_M : display)
  const roundStored = (stored: number) =>
    toStored(Number.parseFloat(toDisplay(stored).toFixed(displayPrecision)))

  return {
    displayUnit: isLength ? 'cm' : unit,
    parseUnit: isLength ? 'cm' : undefined,
    precision: displayPrecision,
    // `280`, `280,5` : pas de `,0` inutile en cm.
    minPrecision: isLength ? 0 : displayPrecision,
    step: isLength ? step * CM_PER_M : step,
    toDisplay,
    toStored,
    roundStored,
  }
}
