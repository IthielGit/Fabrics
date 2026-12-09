'use client'

import { useScene } from '@fabrics/editor'
import { WEBXR_PLUGIN_ID } from '@fabrics/plugin-webxr'
import { usePlanWebXR } from '@fabrics/plugin-webxr/editor'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { webXRWandBindings } from './webxrWandBindings'

export type FabricsWebXRFeature = ReturnType<typeof usePlanWebXR>

const WebXRFeatureContext = createContext<FabricsWebXRFeature | null>(null)

function EnabledWebXRFeature({
  onFeature,
}: {
  onFeature: (feature: FabricsWebXRFeature | null) => void
}) {
  const feature = usePlanWebXR(webXRWandBindings)
  // Keep the context stable when the plugin returns a new aggregate object.
  // biome-ignore lint/correctness/useExhaustiveDependencies: stabilize on public feature fields
  const stableFeature = useMemo(
    () => feature,
    [
      feature.enter,
      feature.entering,
      feature.error,
      feature.exit,
      feature.immersive,
      feature.ready,
      feature.runtime,
      feature.session,
    ],
  )

  useEffect(() => {
    onFeature(stableFeature)
    return () => onFeature(null)
  }, [onFeature, stableFeature])

  return null
}

export function WebXRFeatureRuntime({
  enabled,
  children,
}: {
  enabled: boolean
  children: ReactNode
}) {
  const [feature, setFeature] = useState<FabricsWebXRFeature | null>(null)
  const setFeatureStable = useCallback((next: FabricsWebXRFeature | null) => setFeature(next), [])

  return (
    <WebXRFeatureContext.Provider value={enabled ? feature : null}>
      {children}
      {enabled ? <EnabledWebXRFeature onFeature={setFeatureStable} /> : null}
    </WebXRFeatureContext.Provider>
  )
}

/** The running WebXR feature, or null when the plugin is not installed in this scene. */
export function useWebXRFeature() {
  return useContext(WebXRFeatureContext)
}

export function useWebXRInstalled() {
  return useScene((state) => state.installedPlugins.includes(WEBXR_PLUGIN_ID))
}
