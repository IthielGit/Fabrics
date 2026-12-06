import type { ParametricDescriptor, ZoneNode } from '@fabrics/core'

export const zoneParametrics: ParametricDescriptor<ZoneNode> = {
  groups: [],
  trailingSection: () => import('./quantities-panel'),
}
