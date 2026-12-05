import { fineMetricUnit } from '@pascal-app/core'
import { parseMeasurement } from '@pascal-app/editor'

export function parseCabinetDimensionInput(
  input: string,
  options: {
    locale: string
    metricNotation: 'meters' | 'centimeters' | 'millimeters'
    unit: 'metric' | 'imperial'
  },
): number | null {
  return parseMeasurement(
    input,
    { kind: 'length', unitId: 'm' },
    {
      bareUnit:
        options.unit === 'imperial' ? 'in' : (fineMetricUnit(options.metricNotation)?.label ?? 'm'),
      locale: options.locale,
      system: options.unit === 'imperial' ? 'imperial' : 'metric',
    },
  )
}
