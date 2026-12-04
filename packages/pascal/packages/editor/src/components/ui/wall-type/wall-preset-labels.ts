import type { MessageDescriptor, PascalI18n } from '@pascal-app/core'

/**
 * Display names of the cited wall assembly presets (`WALL_ASSEMBLY_PRESETS`), by preset id.
 * The core keeps its English `label` (MCP, tests); the UI shows these translated names.
 */
const WALL_PRESET_LABELS: Record<string, MessageDescriptor> = {
  'fabrics-brick-200-rendered': /* i18n */ {
    id: 'editor.wallPreset.fabricsBrick200Rendered',
    message: 'Brick 200 mm — render both faces',
  },
  'fabrics-cmu-200-rendered': /* i18n */ {
    id: 'editor.wallPreset.fabricsCmu200Rendered',
    message: 'Concrete block 200 mm — render both faces',
  },
  'exterior-2x4-siding': /* i18n */ {
    id: 'editor.wallPreset.exterior2x4Siding',
    message: 'Exterior 2x4 — lap siding',
  },
  'exterior-2x6-siding': /* i18n */ {
    id: 'editor.wallPreset.exterior2x6Siding',
    message: 'Exterior 2x6 — lap siding',
  },
  'exterior-2x6-stucco': /* i18n */ {
    id: 'editor.wallPreset.exterior2x6Stucco',
    message: 'Exterior 2x6 — stucco',
  },
  'exterior-2x6-brick': /* i18n */ {
    id: 'editor.wallPreset.exterior2x6Brick',
    message: 'Exterior 2x6 — brick veneer',
  },
  'interior-2x4-drywall': /* i18n */ {
    id: 'editor.wallPreset.interior2x4Drywall',
    message: 'Interior 2x4 — drywall both sides',
  },
  'interior-2x6-plumbing': /* i18n */ {
    id: 'editor.wallPreset.interior2x6Plumbing',
    message: 'Interior 2x6 — plumbing wall',
  },
  'exterior-cmu-stucco': /* i18n */ {
    id: 'editor.wallPreset.exteriorCmuStucco',
    message: 'Exterior CMU 8" — stucco',
  },
  'cmu-8-furred-drywall': /* i18n */ {
    id: 'editor.wallPreset.cmu8FurredDrywall',
    message: 'CMU 8" — furring + drywall',
  },
}

/** The translated name of a preset, or its own `label` when it has none (project wall types). */
export function wallPresetLabel(
  i18n: PascalI18n,
  preset: { id: string; label: string },
): string {
  const descriptor = WALL_PRESET_LABELS[preset.id]
  return descriptor ? i18n._(descriptor) : preset.label
}
