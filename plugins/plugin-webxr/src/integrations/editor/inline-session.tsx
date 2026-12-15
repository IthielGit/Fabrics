'use client'

import { useEditorI18n } from '@fabrics/core'
import { useEditor } from '@fabrics/editor'
import { BATCHED_LAYER, OVERLAY_LAYER, useViewer, ZONE_LAYER } from '@fabrics/viewer'
import { RectangleGoggles, Orbit, PersonStanding, RotateCcw } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { createWebXRViewerSession, useWebXRSession } from '../../session'
import { requestGodScaleReset } from '../../xr/god-mode'
import { toggleXRPlayerMode, useXRPlayerMode, XR_PLAYER_MODES } from '../../xr/mode-switching'
import { XRFloatingWorkspace } from '../../xr/wand'
import { XREditorInputBridge } from './input/editor-input-bridge'
import { XREmulatorTestHarnessBridge } from './testing/emulator-test-harness'
import type { FabricsXRWandBindings } from './wand/bindings'
import type { XRQualityPreset } from '../../xr/frame-loop'
import { createFabricsXRWandAdapter } from './wand/create-adapter'
import { collectFabricsStandingScene } from './standing-scene'

export function usePlanWebXR(
  bindings: FabricsXRWandBindings,
  qualityPreset: XRQualityPreset = 'balanced',
) {
  const feature = useWebXRSession(qualityPreset)
  const { session, runtime, fail } = feature

  useEffect(() => {
    if (!session) return
    const editor = useEditor.getState()
    const viewer = useViewer.getState()
    const previous = {
      viewMode: editor.viewMode,
      cameraMode: viewer.cameraMode,
      wallMode: viewer.wallMode,
      levelMode: viewer.levelMode,
    }
    editor.setFirstPersonMode(false)
    editor.setPreviewMode(false)
    editor.setCaptureMode(false)
    editor.setViewMode('3d')
    editor.setMode('select')
    editor.setTool(null)
    viewer.setCameraMode('perspective')
    viewer.setWallMode('up')
    viewer.setLevelMode('stacked')
    return () => {
      const currentEditor = useEditor.getState()
      const currentViewer = useViewer.getState()
      currentEditor.setMode('select')
      currentEditor.setTool(null)
      currentEditor.setViewMode(previous.viewMode)
      currentViewer.setCameraMode(previous.cameraMode)
      currentViewer.setWallMode(previous.wallMode)
      currentViewer.setLevelMode(previous.levelMode)
    }
  }, [session])

  const immersive = useMemo(() => {
    if (!session || runtime.status !== 'ready') return undefined
    const adapter = createFabricsXRWandAdapter(bindings)
    return createWebXRViewerSession(
      runtime.store,
      session,
      undefined,
      <>
        <XREditorInputBridge />
        {process.env.NODE_ENV !== 'production' && <XREmulatorTestHarnessBridge />}
      </>,
      { batched: BATCHED_LAYER, overlay: OVERLAY_LAYER, zone: ZONE_LAYER },
      fail,
      <XRFloatingWorkspace adapter={adapter} />,
      qualityPreset,
      collectFabricsStandingScene,
    )
  }, [bindings, fail, qualityPreset, runtime, session])

  return { ...feature, immersive }
}

export function FabricsWebXRButton({
  feature,
  className,
}: {
  feature: ReturnType<typeof usePlanWebXR>
  className?: string
}) {
  const mode = useXRPlayerMode((state) => state.mode)
  const entryRequested = useXRPlayerMode((state) => state.entryRequested)
  const entryPlaced = useXRPlayerMode((state) => state.entryPlaced)
  const inputLocked = useXRPlayerMode((state) => state.inputLocked)
  const transitionPhase = useXRPlayerMode((state) => state.transitionPhase)
  const entryMessage = useXRPlayerMode((state) => state.entryMessage)
  const i18n = useEditorI18n()
  const active = !!feature.session
  const label = active
    ? i18n._({ id: 'editor.webxr.exit', message: 'Exit VR' })
    : feature.entering
      ? i18n._({ id: 'editor.webxr.entering', message: 'Entering VR…' })
      : i18n._({ id: 'editor.webxr.enter', message: 'Enter VR' })
  // Le bouton reste cliquable quand la VR est impossible : c'est ce clic, et lui seul, qui
  // affiche pourquoi (M24 quater B4, UX-10).
  const canRequest = feature.ready || feature.unavailable || feature.runtime.status === 'error'
  return (
    <>
      <button
        aria-label={label}
        aria-pressed={active}
        className={className}
        disabled={!canRequest || feature.entering}
        onClick={() => void (active ? feature.exit() : feature.enter())}
        title={
          feature.error ??
          (canRequest ? label : i18n._({ id: 'editor.webxr.preparing', message: 'Preparing VR' }))
        }
        type="button"
      >
        <RectangleGoggles className="h-4 w-4" />
      </button>
      {active && (
        <>
          <button
            aria-label={
              entryRequested
                ? entryPlaced
                  ? i18n._({ id: 'editor.webxr.entry.enterPlaced', message: 'Enter placed target' })
                  : i18n._({ id: 'editor.webxr.entry.placeFirst', message: 'Place target in VR first' })
                : mode === XR_PLAYER_MODES.GOD
                  ? i18n._({ id: 'editor.webxr.mode.switchToHuman', message: 'Switch to Human mode' })
                  : i18n._({ id: 'editor.webxr.mode.switchToGod', message: 'Switch to God mode' })
            }
            disabled={inputLocked || (entryRequested && !entryPlaced)}
            className={className}
            onClick={toggleXRPlayerMode}
            type="button"
          >
            {mode === XR_PLAYER_MODES.GOD ? (
              <PersonStanding className="h-4 w-4" />
            ) : (
              <Orbit className="h-4 w-4" />
            )}
          </button>
          {entryRequested && <>
            <span role="status">{entryMessage ?? i18n._({ id: 'editor.webxr.entry.chooseFloor', message: 'Choose a safe floor in VR' })}</span>
            <button disabled={inputLocked} className={className} onClick={() => useXRPlayerMode.getState().retargetEntry()} type="button">{entryPlaced ? i18n._({ id: 'editor.webxr.entry.replace', message: 'Replace target' }) : i18n._({ id: 'editor.webxr.entry.retarget', message: 'Retarget entry' })}</button>
            <button disabled={inputLocked} className={className} onClick={() => useXRPlayerMode.getState().cancelEntry()} type="button">{i18n._({ id: 'editor.webxr.entry.cancel', message: 'Cancel entry' })}</button>
          </>}
          {inputLocked && <span role="status" data-xr-transition-phase={transitionPhase}>{transitionPhase === 'rearm' ? i18n._({ id: 'editor.webxr.transition.rearm', message: 'Release grips, pinches and buttons; center sticks to continue.' }) : i18n._({ id: 'editor.webxr.transition.switching', message: 'Switching mode…' })}</span>}
          {mode === XR_PLAYER_MODES.GOD && (
            <button
              aria-label={i18n._({ id: 'editor.webxr.mode.resetGod', message: 'Reset God view' })}
              disabled={inputLocked}
              className={className}
              onClick={requestGodScaleReset}
              type="button"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </>
      )}
      {feature.error && (
        <span
          role="alert"
          className="absolute top-full right-0 mt-2 max-w-sm rounded-md bg-background p-3 text-sm text-destructive shadow-lg"
        >
          {feature.error}
        </span>
      )}
    </>
  )
}
