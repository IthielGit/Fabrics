export type Point2D = [number, number]

const EPSILON = 1e-7
const KEY_SCALE = 1e6
// Fabrics (M24): margin of the bounding-box pre-checks. Far above EPSILON, so a pair or a point the
// exact tests could still accept is never skipped; only clearly separated ones are.
const BOX_MARGIN = 1e-3

type Edge = {
  start: Point2D
  end: Point2D
  polygonIndex: number
  splits: number[]
}

type Box = { minX: number; minY: number; maxX: number; maxY: number }

function boxOf(points: readonly Point2D[]): Box {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const [x, y] of points) {
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  return { minX, minY, maxX, maxY }
}

function boxesApart(a: Box, b: Box) {
  return (
    a.maxX + BOX_MARGIN < b.minX ||
    b.maxX + BOX_MARGIN < a.minX ||
    a.maxY + BOX_MARGIN < b.minY ||
    b.maxY + BOX_MARGIN < a.minY
  )
}

/**
 * Fabrics (M24): the indices of the boxes that may contain a point (the point is within each one,
 * margin included), found through a uniform grid instead of a scan of every box.
 */
function boxGrid(boxes: readonly Box[]): (point: Point2D) => number[] {
  if (boxes.length === 0) return () => []
  const all = boxes.reduce(
    (acc, box) => ({
      minX: Math.min(acc.minX, box.minX),
      minY: Math.min(acc.minY, box.minY),
      maxX: Math.max(acc.maxX, box.maxX),
      maxY: Math.max(acc.maxY, box.maxY),
    }),
    boxes[0]!,
  )
  const side = Math.max(1, Math.ceil(Math.sqrt(boxes.length)))
  const cellX = Math.max((all.maxX - all.minX) / side, BOX_MARGIN)
  const cellY = Math.max((all.maxY - all.minY) / side, BOX_MARGIN)
  const column = (x: number) => Math.min(side - 1, Math.max(0, Math.floor((x - all.minX) / cellX)))
  const row = (y: number) => Math.min(side - 1, Math.max(0, Math.floor((y - all.minY) / cellY)))
  const cells = new Map<number, number[]>()
  boxes.forEach((box, index) => {
    for (let c = column(box.minX - BOX_MARGIN); c <= column(box.maxX + BOX_MARGIN); c++) {
      for (let r = row(box.minY - BOX_MARGIN); r <= row(box.maxY + BOX_MARGIN); r++) {
        const key = c * side + r
        const list = cells.get(key)
        if (list) list.push(index)
        else cells.set(key, [index])
      }
    }
  })
  return (point) => {
    const list = cells.get(column(point[0]) * side + row(point[1])) ?? []
    return list.filter((index) => !outsideBox(point, boxes[index]!))
  }
}

function outsideBox(point: Point2D, box: Box) {
  return (
    point[0] < box.minX - BOX_MARGIN ||
    point[0] > box.maxX + BOX_MARGIN ||
    point[1] < box.minY - BOX_MARGIN ||
    point[1] > box.maxY + BOX_MARGIN
  )
}

type Segment = {
  start: Point2D
  end: Point2D
  used: boolean
}

function pointsEqual(a: Point2D, b: Point2D, tolerance = EPSILON) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= tolerance
}

function pointKey(point: Point2D) {
  return `${Math.round(point[0] * KEY_SCALE)}:${Math.round(point[1] * KEY_SCALE)}`
}

function interpolate(a: Point2D, b: Point2D, t: number): Point2D {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

function cross(ax: number, ay: number, bx: number, by: number) {
  return ax * by - ay * bx
}

function polygonArea(points: Point2D[]) {
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const current = points[i]!
    const next = points[(i + 1) % points.length]!
    area += current[0] * next[1] - next[0] * current[1]
  }
  return area / 2
}

function pointOnSegment(point: Point2D, start: Point2D, end: Point2D) {
  const dx = end[0] - start[0]
  const dz = end[1] - start[1]
  const crossValue = cross(point[0] - start[0], point[1] - start[1], dx, dz)
  if (Math.abs(crossValue) > EPSILON) return false

  const dot =
    (point[0] - start[0]) * (point[0] - end[0]) + (point[1] - start[1]) * (point[1] - end[1])
  return dot <= EPSILON
}

function pointInPolygonOrOnBoundary(point: Point2D, polygon: Point2D[]) {
  if (
    polygon.some((start, index) =>
      pointOnSegment(point, start, polygon[(index + 1) % polygon.length]!),
    )
  ) {
    return true
  }

  return pointInPolygon(point, polygon)
}

function pointInPolygon(point: Point2D, polygon: Point2D[]) {
  let inside = false

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = polygon[i]!
    const pj = polygon[j]!

    if (pointOnSegment(point, pj, pi)) return false

    const intersects =
      pi[1] > point[1] !== pj[1] > point[1] &&
      point[0] < ((pj[0] - pi[0]) * (point[1] - pi[1])) / (pj[1] - pi[1]) + pi[0]

    if (intersects) inside = !inside
  }

  return inside
}

function normalizeRing(ring: Point2D[]) {
  const normalized: Point2D[] = []

  for (const [x, z] of ring) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue

    const point: Point2D = [x, z]
    const previous = normalized[normalized.length - 1]
    if (!previous || !pointsEqual(previous, point)) {
      normalized.push(point)
    }
  }

  const first = normalized[0]
  const last = normalized[normalized.length - 1]
  if (first && last && pointsEqual(first, last)) {
    normalized.pop()
  }

  if (normalized.length < 3 || Math.abs(polygonArea(normalized)) <= EPSILON) return []
  return polygonArea(normalized) < 0 ? [...normalized].reverse() : normalized
}

function addSplit(edge: Edge, t: number) {
  if (t < -EPSILON || t > 1 + EPSILON) return
  const clamped = Math.max(0, Math.min(1, t))
  if (edge.splits.some((split) => Math.abs(split - clamped) <= EPSILON)) return
  edge.splits.push(clamped)
}

function parameterOnEdge(point: Point2D, edge: Edge) {
  const dx = edge.end[0] - edge.start[0]
  const dz = edge.end[1] - edge.start[1]
  const lengthSquared = dx * dx + dz * dz
  if (lengthSquared <= EPSILON) return 0
  return ((point[0] - edge.start[0]) * dx + (point[1] - edge.start[1]) * dz) / lengthSquared
}

function addIntersectionSplits(left: Edge, right: Edge) {
  const rx = left.end[0] - left.start[0]
  const rz = left.end[1] - left.start[1]
  const sx = right.end[0] - right.start[0]
  const sz = right.end[1] - right.start[1]
  const qpx = right.start[0] - left.start[0]
  const qpz = right.start[1] - left.start[1]
  const denominator = cross(rx, rz, sx, sz)
  const numerator = cross(qpx, qpz, rx, rz)

  if (Math.abs(denominator) <= EPSILON) {
    if (Math.abs(numerator) > EPSILON) return

    for (const point of [left.start, left.end, right.start, right.end]) {
      if (
        pointOnSegment(point, left.start, left.end) &&
        pointOnSegment(point, right.start, right.end)
      ) {
        addSplit(left, parameterOnEdge(point, left))
        addSplit(right, parameterOnEdge(point, right))
      }
    }
    return
  }

  const t = cross(qpx, qpz, sx, sz) / denominator
  const u = cross(qpx, qpz, rx, rz) / denominator
  if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON) return

  addSplit(left, t)
  addSplit(right, u)
}

function buildEdges(polygons: Point2D[][]) {
  const edges: Edge[] = []

  polygons.forEach((polygon, polygonIndex) => {
    for (let i = 0; i < polygon.length; i++) {
      edges.push({
        start: polygon[i]!,
        end: polygon[(i + 1) % polygon.length]!,
        polygonIndex,
        splits: [0, 1],
      })
    }
  })

  // Fabrics (M24): sweep along x. Edges whose boxes are apart cannot meet; only pairs whose x ranges
  // overlap are tested, instead of every pair (a level of a few hundred walls). Each pair is still
  // tested once, lower index first, as before.
  const boxes = edges.map((edge) => boxOf([edge.start, edge.end]))
  const order = edges.map((_, index) => index).sort((a, b) => boxes[a]!.minX - boxes[b]!.minX)
  for (let k = 0; k < order.length; k++) {
    const a = order[k]!
    const boxA = boxes[a]!
    for (let m = k + 1; m < order.length; m++) {
      const b = order[m]!
      const boxB = boxes[b]!
      if (boxB.minX > boxA.maxX + BOX_MARGIN) break
      const [i, j] = a < b ? [a, b] : [b, a]
      const left = edges[i]!
      const right = edges[j]!
      if (left.polygonIndex === right.polygonIndex) continue
      if (boxesApart(boxA, boxB)) continue
      addIntersectionSplits(left, right)
    }
  }

  return edges
}

function buildBoundarySegments(edges: Edge[], polygons: Point2D[][]) {
  const segments: Segment[] = []
  // Fabrics (M24): a point outside a polygon's box is not inside it (same answer, no ray cast); a
  // grid of the boxes gives the few polygons near each point.
  const near = boxGrid(polygons.map((polygon) => boxOf(polygon)))

  for (const edge of edges) {
    const splits = [...edge.splits].sort((a, b) => a - b)

    for (let i = 0; i < splits.length - 1; i++) {
      const startT = splits[i]!
      const endT = splits[i + 1]!
      if (endT - startT <= EPSILON) continue

      const start = interpolate(edge.start, edge.end, startT)
      const end = interpolate(edge.start, edge.end, endT)
      const mid = interpolate(edge.start, edge.end, (startT + endT) / 2)
      const insideAnother = near(mid).some(
        (index) => index !== edge.polygonIndex && pointInPolygon(mid, polygons[index]!),
      )

      if (!insideAnother) {
        segments.push({ start, end, used: false })
      }
    }
  }

  return removeDuplicateInteriorSegments(segments)
}

function segmentKey(segment: Segment) {
  const start = pointKey(segment.start)
  const end = pointKey(segment.end)
  return start < end ? `${start}|${end}` : `${end}|${start}`
}

function removeDuplicateInteriorSegments(segments: Segment[]) {
  const groups = new Map<string, Segment[]>()
  for (const segment of segments) {
    const key = segmentKey(segment)
    const group = groups.get(key)
    if (group) {
      group.push(segment)
    } else {
      groups.set(key, [segment])
    }
  }

  const result: Segment[] = []
  for (const group of groups.values()) {
    if (group.length === 1) {
      result.push(group[0]!)
      continue
    }

    const firstStart = pointKey(group[0]!.start)
    const firstEnd = pointKey(group[0]!.end)
    const hasOppositeDirection = group.some(
      (segment) => pointKey(segment.start) === firstEnd && pointKey(segment.end) === firstStart,
    )

    if (!hasOppositeDirection) {
      result.push(group[0]!)
    }
  }

  return result
}

function assembleRings(segments: Segment[]) {
  const byStart = new Map<string, Segment[]>()
  for (const segment of segments) {
    const key = pointKey(segment.start)
    const group = byStart.get(key)
    if (group) {
      group.push(segment)
    } else {
      byStart.set(key, [segment])
    }
  }

  const rings: Point2D[][] = []

  const nextBoundarySegment = (ring: Point2D[], candidates: Segment[]) => {
    const previous = ring[ring.length - 2]!
    const current = ring[ring.length - 1]!
    const incomingX = current[0] - previous[0]
    const incomingZ = current[1] - previous[1]
    const reverseIncomingAngle = Math.atan2(-incomingZ, -incomingX)
    const clockwiseTurn = (segment: Segment) => {
      const outgoingAngle = Math.atan2(segment.end[1] - current[1], segment.end[0] - current[0])
      const turn = reverseIncomingAngle - outgoingAngle
      return ((turn % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    }

    return [...candidates].sort((left, right) => {
      return (
        clockwiseTurn(left) - clockwiseTurn(right) ||
        pointKey(left.end).localeCompare(pointKey(right.end))
      )
    })[0]
  }

  for (const firstSegment of segments) {
    if (firstSegment.used) continue

    firstSegment.used = true
    const ring: Point2D[] = [firstSegment.start, firstSegment.end]
    const startKey = pointKey(firstSegment.start)
    let currentKey = pointKey(firstSegment.end)

    while (currentKey !== startKey) {
      const candidates = byStart.get(currentKey)?.filter((segment) => !segment.used) ?? []
      const next = nextBoundarySegment(ring, candidates)
      if (!next) break

      next.used = true
      ring.push(next.end)
      currentKey = pointKey(next.end)
    }

    if (currentKey !== startKey) continue

    const last = ring[ring.length - 1]
    if (last && pointsEqual(ring[0]!, last)) {
      ring.pop()
    }

    const normalized = normalizeRing(ring)
    if (normalized.length >= 3) {
      rings.push(normalized)
    }
  }

  return rings
}

export function unionPolygons(polygons: Point2D[][]): Point2D[][] {
  const validPolygons = polygons.map(normalizeRing).filter((polygon) => polygon.length >= 3)
  if (validPolygons.length <= 1) return validPolygons

  const edges = buildEdges(validPolygons)
  const segments = buildBoundarySegments(edges, validPolygons)
  const rings = assembleRings(segments)

  return rings.length > 0 ? rings : validPolygons
}

function buildDifferenceBoundarySegments(edges: Edge[], polygons: Point2D[][]) {
  const subject = polygons[0]
  const cutters = polygons.slice(1)
  if (!subject) return []

  const segments: Segment[] = []

  for (const edge of edges) {
    const splits = [...edge.splits].sort((a, b) => a - b)

    for (let i = 0; i < splits.length - 1; i++) {
      const startT = splits[i]!
      const endT = splits[i + 1]!
      if (endT - startT <= EPSILON) continue

      const start = interpolate(edge.start, edge.end, startT)
      const end = interpolate(edge.start, edge.end, endT)
      const mid = interpolate(edge.start, edge.end, (startT + endT) / 2)

      if (edge.polygonIndex === 0) {
        const insideCutter = cutters.some((cutter) => pointInPolygonOrOnBoundary(mid, cutter))
        if (!insideCutter) {
          segments.push({ start, end, used: false })
        }
        continue
      }

      const insideSubject = pointInPolygon(mid, subject)
      const insideAnotherCutter = cutters.some(
        (cutter, cutterIndex) =>
          cutterIndex !== edge.polygonIndex - 1 && pointInPolygonOrOnBoundary(mid, cutter),
      )

      if (insideSubject && !insideAnotherCutter) {
        segments.push({ start: end, end: start, used: false })
      }
    }
  }

  return removeDuplicateInteriorSegments(segments)
}

export function subtractPolygonsFromPolygon(subject: Point2D[], cutters: Point2D[][]): Point2D[][] {
  const validSubject = normalizeRing(subject)
  if (validSubject.length < 3) return []

  const validCutters = cutters.map(normalizeRing).filter((polygon) => polygon.length >= 3)
  if (validCutters.length === 0) return [validSubject]

  const polygons = [validSubject, ...validCutters]
  const edges = buildEdges(polygons)
  const segments = buildDifferenceBoundarySegments(edges, polygons)
  const rings = assembleRings(segments)

  if (rings.length > 0) return rings

  const fullyCovered = validSubject.every((point) =>
    validCutters.some((cutter) => pointInPolygonOrOnBoundary(point, cutter)),
  )
  return fullyCovered ? [] : [validSubject]
}
