import type { BeamNode, ParametricDescriptor } from '@fabrics/core'

export const beamParametrics: ParametricDescriptor<BeamNode> = {
  groups: [],
  customPanel: () => import('./panel'),
}
