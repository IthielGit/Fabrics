'use client'

import {
  type AnyNodeId,
  type MessageDescriptor,
  RAISE_METRES_PER_STROKE,
  type SiteNode,
  type TerrainVerb,
  useScene, usePascalI18n,
} from '@fabrics/core'
import { formatSceneLength } from '@fabrics/core/units'
import { Mountain, Pipette } from 'lucide-react'
import { brushRadiusRange, flattenSite, resetSiteTerrain } from '../../../lib/terrain-sculpt'
import useEditor from '../../../store/use-editor'
import { Button } from '@fabrics/viewer/ui'
import { SegmentedControl } from './segmented-control'
import { SliderControl } from './slider-control'

const VERB_OPTIONS: Array<{ value: TerrainVerb; iconSrc: string; hint: MessageDescriptor }> = [
  { value: 'raise', iconSrc: '/icons/terrain-raise.webp', hint: /* i18n */ { id: 'editor.controls.terrainSculptPanel.raise', message: 'Raise' } },
  { value: 'lower', iconSrc: '/icons/terrain-lower.webp', hint: /* i18n */ { id: 'editor.controls.terrainSculptPanel.lower', message: 'Lower' } },
  { value: 'flatten', iconSrc: '/icons/terrain-flatten.webp', hint: /* i18n */ { id: 'editor.controls.terrainSculptPanel.flatten', message: 'Flatten' } },
  { value: 'smooth', iconSrc: '/icons/terrain-smooth.webp', hint: /* i18n */ { id: 'editor.controls.terrainSculptPanel.smooth', message: 'Smooth' } },
]

const VERB_HINTS: Record<TerrainVerb, MessageDescriptor> = {
  raise: /* i18n */ {
    id: 'editor.controls.terrainSculptPanel.hintRaise',
    message: 'Drag to raise the ground. One pass moves it up to {distance} — release and drag again to go further.',
  },
  lower: /* i18n */ {
    id: 'editor.controls.terrainSculptPanel.hintLower',
    message: 'Drag to lower the ground. One pass moves it down to {distance}.',
  },
  flatten: /* i18n */ {
    id: 'editor.controls.terrainSculptPanel.hintFlatten',
    message: 'Drag to level the ground toward the target height. It never overshoots.',
  },
  smooth: /* i18n */ {
    id: 'editor.controls.terrainSculptPanel.hintSmooth',
    message: 'Drag to soften slopes and remove ridges. Flat ground stays flat.',
  },
}

/**
 * Sculpt controls for terrain mode — verb, brush, and the two lot-wide actions.
 *
 * A panel rather than a floating HUD because the brush settings are the sort of
 * thing a user adjusts between strokes and then leaves alone, and because
 * sculpting already owns the whole viewport pointer: putting controls over the
 * canvas would put them over the surface being sculpted.
 *
 * Embedders mount this wherever their sculpt controls belong (the community
 * editor puts it in the Build sidebar while sculpt mode is active), exactly like
 * `MaterialPaintPanel`.
 */
export function TerrainSculptPanel() {
  const i18n = usePascalI18n()
  const verb = useEditor((state) => state.terrainVerb)
  const setTerrainVerb = useEditor((state) => state.setTerrainVerb)
  const brush = useEditor((state) => state.terrainBrush)
  const setTerrainBrush = useEditor((state) => state.setTerrainBrush)
  const flattenTarget = useEditor((state) => state.terrainFlattenTarget)
  const setTerrainFlattenTarget = useEditor((state) => state.setTerrainFlattenTarget)
  const sampling = useEditor((state) => state.terrainSampling)
  const setTerrainSampling = useEditor((state) => state.setTerrainSampling)

  const nodes = useScene((state) => state.nodes)
  const rootNodeIds = useScene((state) => state.rootNodeIds)
  const siteId = rootNodeIds[0]
  const siteNode = siteId ? nodes[siteId as AnyNodeId] : undefined
  const site = siteNode?.type === 'site' ? (siteNode as SiteNode) : null
  const [minRadius, maxRadius] = brushRadiusRange(site)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <SegmentedControl
          className="h-14"
          onChange={(next) => setTerrainVerb(next)}
          options={VERB_OPTIONS.map(({ value, iconSrc, hint }) => ({
            value,
            label: (
              <span className="flex flex-col items-center gap-0.5">
                <img
                  alt=""
                  aria-hidden
                  className="size-7 object-contain"
                  draggable={false}
                  height={28}
                  src={iconSrc}
                  width={28}
                />
                <span className="text-[9px] leading-none">{i18n._(hint)}</span>
              </span>
            ),
          }))}
          value={verb}
        />
        <p className="px-0.5 text-muted-foreground text-xs">{i18n._({ ...VERB_HINTS[verb], values: { distance: formatSceneLength(RAISE_METRES_PER_STROKE) } })}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        {/*
          Range from `brushRadiusRange`, shared with the `[`/`]` keys. The low end
          is not a preference: it tracks the field's sample spacing, and a brush
          under it lands between samples and paints nothing at all.
        */}
        <SliderControl
          label={i18n._({ id: 'editor.controls.terrainSculptPanel.size', message: 'Size' })}
          max={maxRadius}
          min={minRadius}
          onChange={(radius) => setTerrainBrush({ radius })}
          precision={1}
          step={0.5}
          unit="m"
          value={brush.radius}
        />
        <SliderControl
          label={i18n._({ id: 'editor.controls.terrainSculptPanel.strength', message: 'Strength' })}
          max={1}
          min={0.05}
          onChange={(strength) => setTerrainBrush({ strength })}
          precision={2}
          step={0.05}
          value={brush.strength}
        />
        <SliderControl
          label={i18n._({ id: 'editor.controls.terrainSculptPanel.softness', message: 'Softness' })}
          max={1}
          min={0}
          onChange={(falloff) => setTerrainBrush({ falloff })}
          precision={2}
          step={0.05}
          value={brush.falloff}
        />
        <SegmentedControl
          onChange={(shape) => setTerrainBrush({ shape })}
          options={[
            { value: 'round', label: i18n._({ id: 'editor.controls.terrainSculptPanel.round', message: 'Round' }) },
            { value: 'square', label: i18n._({ id: 'editor.controls.terrainSculptPanel.square', message: 'Square' }) },
          ]}
          value={brush.shape}
        />
      </div>

      {verb === 'flatten' && (
        <div className="flex flex-col gap-1.5 border-border/60 border-t pt-3">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SliderControl
                label={i18n._({ id: 'editor.controls.terrainSculptPanel.target', message: 'Target' })}
                max={50}
                min={-50}
                onChange={setTerrainFlattenTarget}
                precision={2}
                step={0.1}
                unit="m"
                value={flattenTarget ?? 0}
              />
            </div>
            <Button
              aria-label={i18n._({ id: 'editor.controls.terrainSculptPanel.pickTargetHeightFromTheGround', message: 'Pick target height from the ground' })}
              aria-pressed={sampling}
              onClick={() => setTerrainSampling(!sampling)}
              size="icon-sm"
              type="button"
              variant={sampling ? 'default' : 'outline'}
            >
              <Pipette />
            </Button>
          </div>
          <p className="px-0.5 text-muted-foreground text-xs">
            {sampling
              ? i18n._({ id: 'editor.controls.terrainSculptPanel.clickTheGroundToPickIts', message: 'Click the ground to pick its height as the target.' })
              : flattenTarget === null
                ? i18n._({ id: 'editor.controls.terrainSculptPanel.noTargetYetTheFirstClick', message: 'No target yet — the first click samples the ground under it.' })
                : i18n._({ id: 'editor.controls.terrainSculptPanel.everyFlattenStrokeLevelsTowardThis', message: 'Every flatten stroke levels toward this height.' })}
          </p>
        </div>
      )}

      <div className="flex items-center gap-2 border-border/60 border-t pt-3">
        <Button
          className="flex-1"
          disabled={!site}
          onClick={() => site && flattenSite(site, flattenTarget ?? 0)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Mountain />
          {i18n._({ id: 'editor.controls.terrainSculptPanel.levelLot', message: 'Level lot' })}
        </Button>
        <Button
          className="flex-1"
          disabled={!site?.terrain}
          onClick={() => site && resetSiteTerrain(site)}
          size="sm"
          type="button"
          variant="outline"
        >
          {i18n._({ id: 'editor.controls.terrainSculptPanel.clearTerrain', message: 'Clear terrain' })}
        </Button>
      </div>
    </div>
  )
}
