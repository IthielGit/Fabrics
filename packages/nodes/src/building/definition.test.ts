import { describe, expect, test } from 'vitest'
import { buildingDefinition } from './definition'

describe('buildingDefinition', () => {
  test('accepts level and elevator children', () => {
    expect(buildingDefinition.kind).toBe('building')
    expect(buildingDefinition.schemaVersion).toBe(3)
    expect(
      buildingDefinition.schema.safeParse({
        id: 'building_default',
        type: 'building',
        ...buildingDefinition.defaults(),
        children: ['level_main', 'elevator_main'],
      }).success,
    ).toBe(true)
  })
})
