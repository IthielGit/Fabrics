import type { MetresWarning } from '../../features/measurements/warnings'
import { formatArea, formatLength } from '../../features/units/format'
import { t } from '../../i18n/t'

/** Texte français d'un avertissement des métrés. */
export function metresWarningText(warning: MetresWarning): string {
  switch (warning.kind) {
    case 'roomOverlap':
      return t('measurements.warnings.roomOverlap', { names: warning.roomNames.join(', ') })
    case 'voidOverflow':
      return t('measurements.warnings.voidOverflow', { name: warning.roomName })
    case 'hiddenRoom':
      return t('measurements.warnings.hiddenRoom', { name: warning.roomName })
    case 'coverageGap':
      return t('measurements.warnings.coverageGap', { name: warning.roomName, area: formatArea(warning.area), wallRef: warning.wallRef || 'none' })
    case 'coverageOverflow':
      return t('measurements.warnings.coverageOverflow', { name: warning.roomName, area: formatArea(warning.area), wallRef: warning.wallRef || 'none' })
    case 'noLevel':
      return t('measurements.warnings.noLevel', { type: t(`measurements.warnings.types.${warning.elementType}`) ?? t('measurements.warnings.otherType'), name: warning.elementName })
    case 'openingOutside':
      return t('measurements.warnings.openingOutside', { ref: warning.openingRef, wallRef: warning.wallRef })
    case 'wallZeroHeight':
      return t('measurements.warnings.wallZeroHeight', { ref: warning.wallRef })
    case 'wallInvalidThickness':
      return t('measurements.warnings.wallInvalidThickness', { ref: warning.wallRef })
    case 'wallZeroLength':
      return t('measurements.warnings.wallZeroLength', { ref: warning.wallRef })
    case 'openingOverlap':
      return t('measurements.warnings.openingOverlap', { first: warning.openingRefs[0], second: warning.openingRefs[1] })
    case 'wallGap':
      return t('measurements.warnings.wallGap', { ref: warning.wallRef, otherRef: warning.otherWallRef, gap: formatLength(warning.gap) })
    case 'wallOverlap':
      return t('measurements.warnings.wallOverlap', { first: warning.wallRefs[0], second: warning.wallRefs[1], length: formatLength(warning.length) })
    case 'openingTooTall':
      return t('measurements.warnings.openingTooTall', { opening: warning.openingRef, wall: warning.wallRef })
    case 'openingInvalidSize':
      return t('measurements.warnings.openingInvalidSize', { opening: warning.openingRef })
    case 'roomSelfIntersecting':
      return t('measurements.warnings.roomSelfIntersecting', { name: warning.roomName })
    case 'roofInvalid':
      return t('measurements.warnings.roofInvalid', { name: warning.roofName })
    case 'wallNoMaterial':
      return t('measurements.warnings.wallNoMaterial', { wall: warning.wallRef })
    case 'roomNoName':
      return t('measurements.warnings.roomNoName', { name: warning.roomName })
    case 'suspiciousUnit':
      // Valeur telle que saisie (0,2 mm reste lisible, pas arrondie à 0).
      return t('measurements.warnings.suspiciousUnit', { element: warning.elementRef, field: t(`measurements.warnings.unitFields.${warning.field}`), value: formatLength(warning.value) })
  }
}

/** Éléments à sélectionner quand on clique un avertissement. */
export function metresWarningTargets(warning: MetresWarning): string[] {
  switch (warning.kind) {
    case 'roomOverlap':
      return warning.roomIds
    case 'voidOverflow':
    case 'hiddenRoom':
    case 'coverageGap':
    case 'coverageOverflow':
      return [warning.roomId]
    case 'noLevel':
      return [warning.elementId]
    case 'openingOutside':
      return [warning.openingId]
    case 'openingOverlap':
      return [...warning.openingIds]
    case 'wallGap':
    case 'wallZeroHeight':
    case 'wallInvalidThickness':
    case 'wallZeroLength':
      return [warning.wallId]
    case 'wallOverlap':
      return [...warning.wallIds]
    case 'openingTooTall':
    case 'openingInvalidSize':
      return [warning.openingId]
    case 'roomSelfIntersecting':
    case 'roomNoName':
      return [warning.roomId]
    case 'roofInvalid':
      return [warning.roofId]
    case 'wallNoMaterial':
      return [warning.wallId]
    case 'suspiciousUnit':
      return [warning.elementId]
  }
}

/** Phrase « que faire » d'un avertissement (en français, via `fr.ts`). */
export function metresWarningAdvice(warning: MetresWarning): string {
  return t(`measurements.warnings.advice.${warning.kind}`)
}
