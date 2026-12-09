import type { RoofType } from '@fabrics/core'
import type { FloorplanMode } from '@fabrics/editor'
import type { XRWandBuildModel } from '../../../xr/wand/adapter'

export type FabricsXRBuildType = {
  iconSrc: string
  id: string
  kind?: string
  label: string
  mode?: 'material-paint' | 'terrain-sculpt'
  paletteOrder?: number
}

export type FabricsXRMepItem = {
  iconSrc: string
  id: string
  kind: string
  label: string
}

export type FabricsXRRoofFeature = {
  iconSrc: string
  id: string
  kind?: string
  label: string
}

export type FabricsXRRoofFootprintSource = 'draw' | 'room' | 'walls'

export type PanelToolOption = {
  id: string
  label: string
  value: string
  choices: readonly { label: string; value: string }[]
  set: (value: string) => void
}

export type FabricsXRWandBindings = {
  useBuildPalette: () => XRWandBuildModel
  useToolOptions: () => PanelToolOption[]
  activateBuildTool: (kind: string) => void
  activateModularCabinetTool: () => void
  activatePaintMode: () => void
  activateRoofFeatureTool: (feature: FabricsXRRoofFeature) => void
  activateRoofFootprintSource: (source: FabricsXRRoofFootprintSource) => void
  activateRoofType: (roofType: RoofType) => void
  activateSelectMode: () => void
  activateTerrainSculptMode: () => void
  collectBuildTypes: (floorplanMode: FloorplanMode) => FabricsXRBuildType[]
  collectRoofFeatures: () => FabricsXRRoofFeature[]
  getRoofFootprintSources: (roofType: RoofType) => readonly {
    label: string
    value: FabricsXRRoofFootprintSource
  }[]
  roofTypeOptions: ReadonlyArray<{ label: string; value: RoofType }>
  xrMepItems: readonly FabricsXRMepItem[]
}
