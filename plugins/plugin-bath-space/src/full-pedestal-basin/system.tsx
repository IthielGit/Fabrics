'use client'
import type { SceneApi } from '@fabrics/core'
import WallBasinSystem from '../wall-hung-basin/system'
export default function FullPedestalSystem({ sceneApi }: { sceneApi: SceneApi }) { return <WallBasinSystem sceneApi={sceneApi} pedestal /> }
