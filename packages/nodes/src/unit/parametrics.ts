import type { ParametricDescriptor, UnitNode } from '@fabrics/core'

export const unitParametrics: ParametricDescriptor<UnitNode> = {
  groups: [],
  customPanel: () => import('./unit-panel'),
}
