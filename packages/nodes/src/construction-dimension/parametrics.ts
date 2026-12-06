import type { ConstructionDimensionNode, ParametricDescriptor } from '@fabrics/core'

export const constructionDimensionParametrics: ParametricDescriptor<ConstructionDimensionNode> = {
  groups: [],
  customPanel: () => import('./panel'),
}
