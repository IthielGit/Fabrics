import {
  type FloorplanGeometry,
  area as footprintArea,
  formatAreaLabel,
  type GeometryContext,
  polygonInteriorPoint,
  roomAreaShown,
  useRoomAreas,
  type ZoneNode,
} from '@fabrics/core'

export function buildZoneContextualDimensions(
  node: ZoneNode,
  ctx: GeometryContext,
): FloorplanGeometry | null {
  if (node.autoFromWalls && node.enclosureStatus === 'open') return null
  const polygon = node.polygon
  if (polygon.length < 3) return null
  // Surface fournie par l'application dans la convention du projet (M24 ter A1), comme l'étiquette.
  const shown = roomAreaShown(
    useRoomAreas.getState().byZone,
    node.id,
    footprintArea([{ outer: polygon, holes: node.holes ?? [] }]),
  )
  const area = shown.area
  const centroid = polygonInteriorPoint(node, true)
  if (area <= 1e-6) return null

  return {
    kind: 'dimension-label',
    appearance: 'outlined',
    cx: centroid[0],
    cy: centroid[1],
    text: `${formatAreaLabel(area, ctx.viewState?.unit ?? 'metric', 1)}${shown.convention ? ` · ${shown.convention}` : ''}`,
    angle: 0,
  }
}
