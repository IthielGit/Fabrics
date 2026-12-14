'use client'

import { useEditorI18n } from '@fabrics/core'
import { Maximize, Minus, Plus } from 'lucide-react'
import { cn } from '../../lib/utils'

const BUTTON =
  'inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/80 transition-colors ' +
  'hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 pointer-coarse:h-10 pointer-coarse:w-10'

/**
 * Zoom buttons of the plan (Fabrics, M24 ter A3): −, the current zoom, + and "fit", in the plan's
 * bottom-right corner, so a laptop without a mouse can frame the drawing in one click. The zoom is
 * shown as a percentage of the fitted view, never as a screen scale (it depends on the monitor,
 * docs/02-ARCHITECTURE.md); the print scale is chosen when exporting.
 */
export function FloorplanZoomControls({
  zoomPercent,
  onZoomIn,
  onZoomOut,
  onFit,
  className,
}: {
  zoomPercent: number
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  className?: string
}) {
  const i18n = useEditorI18n()
  const zoomOut = i18n._({ id: 'editor.floorplanZoom.out', message: 'Zoom out' })
  const zoomIn = i18n._({ id: 'editor.floorplanZoom.in', message: 'Zoom in' })
  const fit = i18n._({ id: 'editor.floorplanZoom.fit', message: 'Fit the plan (ZF)' })
  return (
    <div
      className={cn(
        'pointer-events-auto absolute right-3 bottom-3 z-30 flex items-center gap-0.5 rounded-full border border-border bg-card/90 p-0.5 shadow-sm backdrop-blur-md',
        className,
      )}
      data-floorplan-zoom-controls=""
    >
      <button aria-label={zoomOut} className={BUTTON} onClick={onZoomOut} title={zoomOut} type="button">
        <Minus aria-hidden className="h-4 w-4" />
      </button>
      <span
        aria-label={i18n._({ id: 'editor.floorplanZoom.level', message: 'Zoom level' })}
        className="min-w-11 text-center text-xs tabular-nums text-muted-foreground"
      >
        {Math.round(zoomPercent)} %
      </span>
      <button aria-label={zoomIn} className={BUTTON} onClick={onZoomIn} title={zoomIn} type="button">
        <Plus aria-hidden className="h-4 w-4" />
      </button>
      <button aria-label={fit} className={BUTTON} onClick={onFit} title={fit} type="button">
        <Maximize aria-hidden className="h-4 w-4" />
      </button>
    </div>
  )
}
