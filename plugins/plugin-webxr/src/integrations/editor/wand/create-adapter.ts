import type { XRWandAdapter } from '../../../xr/wand'
import type { FabricsXRWandBindings } from './bindings'
import { useFabricsXRWandItemsPanelModel } from './models/items-model'
import { useFabricsXRWandBuildModel } from './models/build-model'
import { useFabricsXRWandPaintModel } from './models/paint-model'
import { useFabricsXRWandSettingsModel } from './models/settings-model'

export function createFabricsXRWandAdapter(bindings: FabricsXRWandBindings): XRWandAdapter {
  return {
    useBuildModel: (options) => useFabricsXRWandBuildModel(bindings, options),
    useItemsModel: () => useFabricsXRWandItemsPanelModel(bindings),
    usePaintModel: () => useFabricsXRWandPaintModel(bindings),
    useSettingsModel: (options) => useFabricsXRWandSettingsModel(bindings, options),
  }
}
