'use client'
import type { SceneApi } from '@fabrics/core'
import WallBasinSystem from '../wall-hung-basin/system'
export default function HalfPedestalSystem({ sceneApi }: { sceneApi: SceneApi }) { return <WallBasinSystem sceneApi={sceneApi} halfPedestal /> }
