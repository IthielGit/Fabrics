import {
  type FloorplanGeometry,
  type FloorplanPoint,
  floorplanGeometryMetadata,
  type GeometryContext,
  type Point2D,
  readFloorplanContext,
  resolveStairArcDimensions,
  resolveStairTotalRise,
  resolveStairWinder,
  type StairNode,
  defaultI18n,
  useScene,
} from '@fabrics/core'
import {
  type ConstructionLengthProfile,
  type ConstructionMetricNotation,
  formatConstructionLength,
} from '../shared/construction-length'
import type {
  FloorplanStairArrowEntry,
  FloorplanStairEntry,
  FloorplanStairSegmentEntry,
} from './plan-entry'

const ANNOTATION_OFFSET = 0.28
const ANNOTATION_FONT_SIZE = 0.125
const DIRECTION_FONT_SIZE = 0.16
const DIRECTION_LABEL_SIDE = 0.18
const DIRECTION_LABEL_ALONG = 0.3
const BREAK_POSITION = 0.68
const BREAK_ZIGZAG = 0.07
const MIN_ARROW_HEAD = 0.14
const MAX_ARROW_HEAD = 0.24

export type StairPlanDirection = 'up' | 'down'

/**
 * Sens de l'escalier écrit sur le plan (M24 ter, C5) : « ↑ MONTANT » / « ↓ DESCENDANT » en français.
 * Toujours visible (sans rôle d'annotation) et repris sur les feuilles imprimées (`sheetText`).
 */
export function stairDirectionLabel(direction: StairPlanDirection): string {
  return direction === 'up'
    ? defaultI18n._({ id: 'node.stair.plan.up', message: 'UP' })
    : defaultI18n._({ id: 'node.stair.plan.down', message: 'DN' })
}

function flightNote(count: number, riser: string, tread: string, width: string): string {
  return defaultI18n._({
    id: 'node.stair.plan.flight',
    message: '{count} R @ {riser} · T {tread} · CLR W {width}',
    values: { count, riser, tread, width },
  })
}

function railNote(mode: Exclude<StairNode['railingMode'], 'none'>, height: string): string {
  const side =
    mode === 'left'
      ? defaultI18n._({ id: 'node.stair.plan.rail.left', message: 'LEFT' })
      : mode === 'right'
        ? defaultI18n._({ id: 'node.stair.plan.rail.right', message: 'RIGHT' })
        : defaultI18n._({ id: 'node.stair.plan.rail.both', message: 'BOTH' })
  return defaultI18n._({ id: 'node.stair.plan.rail', message: 'RAIL {side} @ {height}', values: { side, height } })
}

export function resolveStairPlanDirection(
  stair: StairNode,
  activeLevelId: string | null | undefined,
): StairPlanDirection {
  if (
    activeLevelId &&
    stair.toLevelId &&
    stair.toLevelId !== stair.fromLevelId &&
    activeLevelId === stair.toLevelId
  ) {
    return 'down'
  }
  return 'up'
}

export function resolveStraightStairDirectionArrow(
  entry: FloorplanStairEntry,
  direction: StairPlanDirection,
): FloorplanStairArrowEntry | null {
  const arrow = entry.arrow
  if (!arrow || direction === 'up') return arrow
  const polyline = [...arrow.polyline].reverse()
  const tip = polyline[polyline.length - 1]
  const tail = polyline[polyline.length - 2]
  if (!(tip && tail)) return null

  const bodyLength = distance(tail, tip)
  if (bodyLength <= Number.EPSILON) return null
  const headLength = clamp(bodyLength * 0.72, MIN_ARROW_HEAD, MAX_ARROW_HEAD)
  const directionX = (tip.x - tail.x) / bodyLength
  const directionY = (tip.y - tail.y) / bodyLength
  const base = {
    x: tip.x - directionX * headLength,
    y: tip.y - directionY * headLength,
  }
  const halfWidth = headLength * 0.34
  return {
    polyline,
    head: [
      tip,
      { x: base.x - directionY * halfWidth, y: base.y + directionX * halfWidth },
      { x: base.x + directionY * halfWidth, y: base.y - directionX * halfWidth },
    ],
  }
}

export function stairPlanBreakStep(stepCount: number): number {
  return Math.max(1, Math.ceil(Math.max(1, Math.round(stepCount)) * BREAK_POSITION))
}

export function buildStairDocumentation(
  stair: StairNode,
  entry: FloorplanStairEntry,
  ctx: GeometryContext,
): FloorplanGeometry[] {
  const activeLevelId = ctx.parent?.type === 'level' ? ctx.parent.id : stair.parentId
  const direction = resolveStairPlanDirection(stair, activeLevelId)
  const unit = ctx.viewState?.unit ?? 'metric'
  const floorplanContext = readFloorplanContext(ctx)
  const profile: ConstructionLengthProfile =
    floorplanContext.purpose === 'document' ? 'document' : 'editor'
  const metricNotation = floorplanContext.metricNotation
  const stroke = ctx.viewState?.palette.measurementStroke ?? '#334155'
  return stair.stairType === 'straight'
    ? buildStraightDocumentation(stair, entry, direction, unit, profile, metricNotation, stroke)
    : buildCurvedDocumentation(stair, direction, unit, profile, metricNotation, stroke)
}

function buildStraightDocumentation(
  stair: StairNode,
  entry: FloorplanStairEntry,
  direction: StairPlanDirection,
  unit: 'metric' | 'imperial',
  profile: ConstructionLengthProfile,
  metricNotation: ConstructionMetricNotation,
  stroke: string,
): FloorplanGeometry[] {
  const geometries: FloorplanGeometry[] = []
  const arrow = resolveStraightStairDirectionArrow(entry, direction)
  const arrowStart = arrow?.polyline[0]
  const arrowNext = arrow?.polyline[1]
  if (arrowStart && arrowNext) {
    const arrowDirection = normalizedDirection(arrowStart, arrowNext)
    // À côté de la flèche, un peu après son départ (C5) : là, le mot ne gêne pas les cotes des pièces.
    const labelPoint = arrowDirection
      ? {
          x: arrowStart.x - arrowDirection.y * DIRECTION_LABEL_SIDE + arrowDirection.x * DIRECTION_LABEL_ALONG,
          y: arrowStart.y + arrowDirection.x * DIRECTION_LABEL_SIDE + arrowDirection.y * DIRECTION_LABEL_ALONG,
        }
      : arrowStart
    geometries.push(
      directionText(labelPoint, direction, stroke),
    )
  }

  let railNotePlaced = false
  for (const segmentEntry of entry.segments) {
    if (segmentEntry.segment.segmentType !== 'stair') continue
    if (segmentEntry.segment.winder) {
      const segment = segmentEntry.segment,
        layout = resolveStairWinder(segment)!
      const anchor = segmentEntry.polygon[0]!
      geometries.push(
        annotationText(
          { x: anchor.x + 0.18, y: anchor.y + 0.18 },
          defaultI18n._({
            id: 'node.stair.plan.winder',
            message: '{count} R @ {riser} · WINDER T {tread} · CLR W {width}',
            values: {
              count: segment.stepCount,
              riser: formatConstructionLength(segment.height / segment.stepCount, unit, profile, { metricNotation }),
              tread: formatConstructionLength(layout.going, unit, profile, { metricNotation }),
              width: formatConstructionLength(segment.width, unit, profile, { metricNotation }),
            },
          }),
          ANNOTATION_FONT_SIZE,
          stroke,
        ),
      )
      continue
    }
    const frame = segmentFrame(segmentEntry)
    if (!frame) continue
    const segment = segmentEntry.segment
    const riserCount = Math.max(1, Math.round(segment.stepCount))
    const riserHeight = segment.height / riserCount
    const treadDepth = segment.length / riserCount
    const rightAnchor = {
      x: frame.rightMid.x + frame.widthDirection.x * ANNOTATION_OFFSET,
      y: frame.rightMid.y + frame.widthDirection.y * ANNOTATION_OFFSET,
    }
    geometries.push(
      annotationText(
        rightAnchor,
        flightNote(
          riserCount,
          formatConstructionLength(riserHeight, unit, profile, { metricNotation }),
          formatConstructionLength(treadDepth, unit, profile, { metricNotation }),
          formatConstructionLength(segment.width, unit, profile, { metricNotation }),
        ),
        ANNOTATION_FONT_SIZE,
        stroke,
      ),
      buildStraightBreakLine(segmentEntry, stroke),
    )

    if (!railNotePlaced && stair.railingMode !== 'none') {
      const leftAnchor = {
        x: frame.leftMid.x - frame.widthDirection.x * ANNOTATION_OFFSET,
        y: frame.leftMid.y - frame.widthDirection.y * ANNOTATION_OFFSET,
      }
      geometries.push(
        annotationText(
          leftAnchor,
          railNote(stair.railingMode, formatConstructionLength(stair.railingHeight, unit, profile, { metricNotation })),
          ANNOTATION_FONT_SIZE,
          stroke,
        ),
      )
      railNotePlaced = true
    }
  }
  return geometries
}

function buildCurvedDocumentation(
  stair: StairNode,
  direction: StairPlanDirection,
  unit: 'metric' | 'imperial',
  profile: ConstructionLengthProfile,
  metricNotation: ConstructionMetricNotation,
  stroke: string,
): FloorplanGeometry[] {
  const layout = resolveStairArcDimensions(
    stair,
    resolveStairTotalRise(stair, useScene.getState().nodes),
  )
  const {
    stepCount,
    sweepAngle: sweep,
    innerRadius,
    outerRadius,
    walkingRadius,
    riserHeight,
    going: treadDepth,
  } = layout
  const startAngle = -stair.rotation - sweep / 2
  const endAngle = startAngle + sweep
  const center = { x: stair.position[0], y: stair.position[2] }
  const noteAngle = (startAngle + endAngle) / 2
  const notePoint = arcPoint(center, outerRadius + ANNOTATION_OFFSET, noteAngle)
  const directionAngle = direction === 'up' ? startAngle + sweep * 0.18 : endAngle - sweep * 0.18
  const directionPoint = arcPoint(center, walkingRadius, directionAngle)
  const breakAngle = startAngle + sweep * BREAK_POSITION
  const geometries: FloorplanGeometry[] = [
    annotationText(
      notePoint,
      defaultI18n._({
        id: 'node.stair.plan.curvedFlight',
        message: '{count} R @ {riser} · T(CL) {tread} · CLR W {width}',
        values: {
          count: stepCount,
          riser: formatConstructionLength(riserHeight, unit, profile, { metricNotation }),
          tread: formatConstructionLength(treadDepth, unit, profile, { metricNotation }),
          width: formatConstructionLength(layout.width, unit, profile, { metricNotation }),
        },
      }),
      ANNOTATION_FONT_SIZE,
      stroke,
    ),
    directionText(directionPoint, direction, stroke),
    buildCurvedBreakLine(center, innerRadius, outerRadius, breakAngle, stroke),
  ]
  if (stair.railingMode !== 'none') {
    geometries.push(
      annotationText(
        arcPoint(center, outerRadius + ANNOTATION_OFFSET * 2, noteAngle),
        railNote(stair.railingMode, formatConstructionLength(stair.railingHeight, unit, profile, { metricNotation })),
        ANNOTATION_FONT_SIZE,
        stroke,
      ),
    )
  }
  return geometries
}

function buildStraightBreakLine(
  segmentEntry: FloorplanStairSegmentEntry,
  stroke: string,
): FloorplanGeometry {
  const [backLeft, backRight, frontRight, frontLeft] = segmentEntry.innerPolygon
  if (!(backLeft && backRight && frontRight && frontLeft)) {
    return { kind: 'group', children: [] }
  }
  const left = interpolate(backLeft, frontLeft, BREAK_POSITION)
  const right = interpolate(backRight, frontRight, BREAK_POSITION)
  const travel = normalizedDirection(backLeft, frontLeft) ?? { x: 0, y: 1 }
  return {
    kind: 'polyline',
    points: [
      toTuple(left),
      offset(interpolate(left, right, 0.42), travel, BREAK_ZIGZAG),
      offset(interpolate(left, right, 0.5), travel, -BREAK_ZIGZAG),
      offset(interpolate(left, right, 0.58), travel, BREAK_ZIGZAG),
      toTuple(right),
    ],
    fill: 'none',
    stroke,
    strokeWidth: 1.5,
    vectorEffect: 'non-scaling-stroke',
    // Ligne de coupure (C5) : fait partie du symbole, toujours dessinée, à l'écran comme à l'impression.
  }
}

function buildCurvedBreakLine(
  center: Point2D,
  innerRadius: number,
  outerRadius: number,
  angle: number,
  stroke: string,
): FloorplanGeometry {
  const radial = { x: Math.cos(angle), y: Math.sin(angle) }
  const tangent = { x: -radial.y, y: radial.x }
  const pointAt = (t: number, tangentOffset = 0): FloorplanPoint => {
    const radius = innerRadius + (outerRadius - innerRadius) * t
    return [
      center.x + radial.x * radius + tangent.x * tangentOffset,
      center.y + radial.y * radius + tangent.y * tangentOffset,
    ]
  }
  return {
    kind: 'polyline',
    points: [
      pointAt(0),
      pointAt(0.42, BREAK_ZIGZAG),
      pointAt(0.5, -BREAK_ZIGZAG),
      pointAt(0.58, BREAK_ZIGZAG),
      pointAt(1),
    ],
    fill: 'none',
    stroke,
    strokeWidth: 1.5,
    vectorEffect: 'non-scaling-stroke',
    // Ligne de coupure (C5) : fait partie du symbole, toujours dessinée, à l'écran comme à l'impression.
  }
}

function directionText(point: Point2D, direction: StairPlanDirection, fill: string): FloorplanGeometry {
  return annotationText(point, stairDirectionLabel(direction), DIRECTION_FONT_SIZE, fill, { sheetText: true })
}

function annotationText(
  point: Point2D,
  text: string,
  fontSize: number,
  fill: string,
  metadata: Parameters<typeof floorplanGeometryMetadata>[0] = { annotationRole: 'stair-annotation' },
): FloorplanGeometry {
  return {
    kind: 'text',
    x: point.x,
    y: point.y,
    text,
    fontSize,
    fill,
    stroke: '#ffffff',
    strokeWidth: fontSize * 0.22,
    paintOrder: 'stroke',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontWeight: 650,
    textAnchor: 'middle',
    dominantBaseline: 'central',
    upright: true,
    metadata: floorplanGeometryMetadata(metadata),
  }
}

function segmentFrame(segmentEntry: FloorplanStairSegmentEntry) {
  const [backLeft, backRight, frontRight, frontLeft] = segmentEntry.polygon
  if (!(backLeft && backRight && frontRight && frontLeft)) return null
  const widthDirection = normalizedDirection(backLeft, backRight)
  if (!widthDirection) return null
  return {
    widthDirection,
    leftMid: interpolate(backLeft, frontLeft, 0.5),
    rightMid: interpolate(backRight, frontRight, 0.5),
  }
}

function arcPoint(center: Point2D, radius: number, angle: number): Point2D {
  return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius }
}

function normalizedDirection(start: Point2D, end: Point2D): Point2D | null {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  return length <= Number.EPSILON ? null : { x: dx / length, y: dy / length }
}

function interpolate(start: Point2D, end: Point2D, t: number): Point2D {
  return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t }
}

function offset(point: Point2D, direction: Point2D, amount: number): FloorplanPoint {
  return [point.x + direction.x * amount, point.y + direction.y * amount]
}

function toTuple(point: Point2D): FloorplanPoint {
  return [point.x, point.y]
}

function distance(first: Point2D, second: Point2D): number {
  return Math.hypot(second.x - first.x, second.y - first.y)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
