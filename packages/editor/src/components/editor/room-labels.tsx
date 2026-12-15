'use client'

import {
  type AnyNode,
  type AnyNodeId,
  polygonInteriorPoint,
  useEditorI18n,
  useLocale,
  useScene,
  type ZoneNode,
} from '@fabrics/core'
import { useViewer } from '@fabrics/viewer'
import {
  type RoomLabelEntry,
  roomLabelEntries,
  selectionModifiersFromEvent,
  useRoomAreaText,
  zoneLabel,
} from '@fabrics/viewer/ui'
import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useRoomRecords } from '../../hooks/use-selected-room'
import { clickZoneArea, hoverZoneArea, leaveZoneArea } from '../../lib/room-zone-routing'
import useEditor from '../../store/use-editor'
import { isViewVisible, VIEW_2D } from '../../store/view-layout'
import { useFloorplanSceneRotation } from '../editor-2d/floorplan-render-context'

function useRoomLabelEntries(levelId: string | null): RoomLabelEntry[] {
  const rooms = useRoomRecords(levelId)
  const zones = useScene(
    useShallow((s) =>
      levelId
        ? Object.values(s.nodes).filter(
            (node): node is ZoneNode => node.type === 'zone' && node.parentId === levelId,
          )
        : [],
    ),
  )
  return useMemo(() => roomLabelEntries(rooms, zones), [rooms, zones])
}

function useLabelZone(zoneId: string) {
  const zone = useScene((s) => s.nodes[zoneId as AnyNodeId] as ZoneNode | undefined)
  return zone && zone.visible !== false ? zone : null
}

/**
 * Room tags drawn in the 2D plan itself (M24 ter C4): the name in capitals and the area below in
 * smaller type, at drawing scale (they grow and shrink with the zoom like the walls), with no bubble
 * behind them. A tag is dragged to a better place (stored on the zone as `labelOffset`, which the
 * printed sheets follow too); a double-click puts it back; a plain click selects the room.
 */
export function RoomLabels2D({ levelId }: { levelId: string | null }) {
  const planShown = useEditor((s) => isViewVisible(s, VIEW_2D))
  // While a unit is painted, the zones draw their own tags (`zone/floorplan`).
  const focusedUnitId = useViewer((s) => s.focusedUnitId)
  const entries = useRoomLabelEntries(planShown && !focusedUnitId ? levelId : null)
  const interactive = useEditor((s) => s.mode === 'select' && s.phase === 'building')
  const rotation = useFloorplanSceneRotation()
  if (entries.length === 0) return null
  return (
    <g className="floorplan-room-tags" style={interactive ? undefined : NO_POINTER_EVENTS}>
      {entries.map((entry) => (
        <RoomTag2D entry={entry} interactive={interactive} key={entry.zoneId} rotation={rotation} />
      ))}
    </g>
  )
}

const NO_POINTER_EVENTS = { pointerEvents: 'none' } as const
/** Name and area heights on the plan, metres (≈ 3,5 mm and 2,5 mm on a 1:50 sheet). */
const TAG_NAME_SIZE = 0.18
const TAG_AREA_SIZE = 0.13
/** Below this movement (metres) a press on a tag is a click, not a drag. */
const TAG_DRAG_THRESHOLD = 0.03

type Vec2 = [number, number]

function localPoint(element: SVGGraphicsElement | null, clientX: number, clientY: number): Vec2 | null {
  const matrix = element?.getScreenCTM()
  const svg = element?.ownerSVGElement
  if (!matrix || !svg) return null
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const local = point.matrixTransform(matrix.inverse())
  return [local.x, local.y]
}

function RoomTag2D({
  entry,
  interactive,
  rotation,
}: {
  entry: RoomLabelEntry
  interactive: boolean
  rotation: number
}) {
  const i18n = useEditorI18n()
  const zone = useLabelZone(entry.zoneId)
  const unit = useViewer((s) => s.unit)
  const locale = useLocale()
  const area = useRoomAreaText(entry.zoneId, entry.area, unit, locale)
  const anchor = useMemo(
    () => polygonInteriorPoint({ polygon: entry.polygon, holes: entry.holes }),
    [entry.polygon, entry.holes],
  )
  const frameRef = useRef<SVGGElement>(null)
  const drag = useRef<{ start: Vec2; moved: boolean } | null>(null)
  const [shift, setShift] = useState<Vec2 | null>(null)
  useEffect(() => () => leaveZoneArea(entry.zoneId), [entry.zoneId])
  if (!zone) return null
  const name = zoneLabel(zone, i18n).toLocaleUpperCase(locale)
  const stored = (zone.labelOffset ?? [0, 0]) as Vec2
  const x = anchor[0] + stored[0] + (shift?.[0] ?? 0)
  const y = anchor[1] + stored[1] + (shift?.[1] ?? 0)

  const onPointerDown = (event: ReactPointerEvent<SVGGElement>) => {
    if (!interactive || event.button !== 0) return
    const start = localPoint(frameRef.current, event.clientX, event.clientY)
    if (!start) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { start, moved: false }
  }
  const onPointerMove = (event: ReactPointerEvent<SVGGElement>) => {
    const current = drag.current
    if (!current) return
    const at = localPoint(frameRef.current, event.clientX, event.clientY)
    if (!at) return
    const delta: Vec2 = [at[0] - current.start[0], at[1] - current.start[1]]
    if (!current.moved && Math.hypot(delta[0], delta[1]) < TAG_DRAG_THRESHOLD) return
    current.moved = true
    setShift(delta)
  }
  const onPointerUp = (event: ReactPointerEvent<SVGGElement>) => {
    const current = drag.current
    drag.current = null
    if (!current) return
    event.stopPropagation()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (!current.moved || !shift) {
      setShift(null)
      clickZoneArea(entry.zoneId, selectionModifiersFromEvent(event))
      return
    }
    const round = (value: number) => Math.round(value * 100) / 100
    const next: Vec2 = [round(stored[0] + shift[0]), round(stored[1] + shift[1])]
    setShift(null)
    useScene.getState().updateNode(entry.zoneId as AnyNodeId, {
      labelOffset: next[0] === 0 && next[1] === 0 ? undefined : next,
    } as Partial<AnyNode>)
  }
  const onDoubleClick = (event: ReactMouseEvent<SVGGElement>) => {
    if (!interactive || !zone.labelOffset) return
    event.stopPropagation()
    useScene.getState().updateNode(entry.zoneId as AnyNodeId, { labelOffset: undefined } as Partial<AnyNode>)
  }

  return (
    <g ref={frameRef}>
      <g
        data-room-tag={entry.zoneId}
        onDoubleClick={onDoubleClick}
        onPointerCancel={() => {
          drag.current = null
          setShift(null)
        }}
        onPointerDown={onPointerDown}
        onPointerEnter={(event) => hoverZoneArea(entry.zoneId, selectionModifiersFromEvent(event))}
        onPointerLeave={() => leaveZoneArea(entry.zoneId)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{ cursor: interactive ? (shift ? 'grabbing' : 'grab') : undefined }}
        transform={`translate(${x} ${y}) rotate(${-rotation})`}
      >
        <text
          dominantBaseline="central"
          fill="#1f2937"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontSize={TAG_NAME_SIZE}
          fontWeight={700}
          paintOrder="stroke"
          stroke="#ffffff"
          strokeLinejoin="round"
          strokeWidth={TAG_NAME_SIZE * 0.22}
          textAnchor="middle"
          y={-TAG_NAME_SIZE * 0.55}
        >
          {name}
        </text>
        <text
          dominantBaseline="central"
          fill="#374151"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontSize={TAG_AREA_SIZE}
          fontWeight={500}
          paintOrder="stroke"
          stroke="#ffffff"
          strokeLinejoin="round"
          strokeWidth={TAG_AREA_SIZE * 0.22}
          textAnchor="middle"
          y={TAG_AREA_SIZE * 0.75}
        >
          {area}
        </text>
      </g>
    </g>
  )
}
