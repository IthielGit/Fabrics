import type { AnyNode } from '@fabrics/core'
import type { FloorplanSchedule } from '@fabrics/editor'
import { PLANT_PRESET_BY_KEY } from '../plant/domain/catalog'
import { TREE_SPECIES_BY_KEY } from '../tree/domain/species'
import { plantingCode } from './planting-codes'

type ScheduleNode = { id: string; type: string; species?: string; preset?: string; name?: string }
type ScheduleInput = { siblings: readonly ScheduleNode[]; unit: 'metric' | 'imperial'; nodes?: Readonly<Record<string, AnyNode>>; levelId?: string }

export function plantingSchedule({ siblings }: ScheduleInput): FloorplanSchedule | null {
  if (!siblings.length) return null
  const groups = new Map<string, { code: string; name: string; botanical: string; count: number }>()
  for (const node of siblings) {
    const key = node.species ?? node.preset ?? node.id
    const species = TREE_SPECIES_BY_KEY[node.species ?? '']
    const preset = PLANT_PRESET_BY_KEY[node.preset ?? '']
    const row = groups.get(key) ?? { code: plantingCode(node), name: species?.name ?? preset?.name ?? node.name ?? 'Plant', botanical: species?.latin ?? '', count: 0 }
    row.count++
    groups.set(key, row)
  }
  return { id: `${siblings[0]!.type}:schedule`, title: siblings[0]!.type === 'landscape:tree' ? 'Tree schedule' : 'Plant schedule',
    columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Plant', weight: 2 }, { key: 'botanical', label: 'Botanical name', weight: 2 }, { key: 'count', label: 'Quantity' }],
    rows: [...groups].sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, row]) => ({ id, cells: { code: row.code, name: row.name, botanical: row.botanical || '—', count: String(row.count) } })) }
}
