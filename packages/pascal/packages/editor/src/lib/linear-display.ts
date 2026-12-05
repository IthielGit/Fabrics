import {
  fineMetricUnit,
  getLinearUnitLabel,
  type LinearUnit,
  linearUnitToMeters,
  type MetricNotation,
  metersToLinearUnit,
} from '@pascal-app/core'

export function getLinearDisplay(
  unit: string,
  viewerUnit: LinearUnit,
  metricNotation: MetricNotation,
  precision: number,
  step: number,
) {
  const isImperial = unit === 'm' && viewerUnit === 'imperial'
  // Host-pinned centimetres or millimetres (Fabrics): shown to the millimetre at most.
  const fine = unit === 'm' && viewerUnit === 'metric' ? fineMetricUnit(metricNotation) : null
  const displayUnit = isImperial ? getLinearUnitLabel('imperial') : fine ? fine.label : unit
  // cm keeps one decimal (to the millimetre) but drops a useless `,0`: `280`, `280,5`.
  const displayPrecision = fine ? fine.fractionDigits : precision
  const minPrecision = fine ? 0 : displayPrecision
  const displayStep = fine ? step * fine.factor : step
  const parseUnit = isImperial ? 'ft' : fine ? fine.label : undefined
  const toDisplay = (stored: number) =>
    isImperial ? metersToLinearUnit(stored, 'imperial') : fine ? stored * fine.factor : stored
  const toStored = (display: number) =>
    isImperial ? linearUnitToMeters(display, 'imperial') : fine ? display / fine.factor : display
  const roundStored = (stored: number) =>
    toStored(Number.parseFloat(toDisplay(stored).toFixed(displayPrecision)))

  return {
    isImperial,
    displayUnit,
    parseUnit,
    precision: displayPrecision,
    minPrecision,
    step: displayStep,
    toDisplay,
    toStored,
    roundStored,
  }
}
