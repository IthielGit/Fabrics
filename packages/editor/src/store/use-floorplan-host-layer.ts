import type { ComponentType } from 'react'
import { create } from 'zustand'

/** Props of the application's plan layer: the level shown (scene node id). */
export type FloorplanHostLayerProps = { levelId: string | null }

type FloorplanHostLayerState = {
  layer: ComponentType<FloorplanHostLayerProps> | null
  setLayer: (layer: ComponentType<FloorplanHostLayerProps> | null) => void
}

/**
 * A layer the application draws over the level plan, in plan metres (M24 bis U6, A3): the one
 * dimensioning engine of Fabrics (automatic dimensions and opening marks P01 / F01). The editor no
 * longer draws its own automatic dimensions nor opening marks.
 */
const useFloorplanHostLayer = create<FloorplanHostLayerState>()((set) => ({
  layer: null,
  setLayer: (layer) => set({ layer }),
}))

export default useFloorplanHostLayer
