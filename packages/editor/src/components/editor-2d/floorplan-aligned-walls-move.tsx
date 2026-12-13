'use client'

import { useLocale, useEditorI18n } from '@fabrics/core'
import { useRef, useState } from 'react'
import type { AlignedWallGroup } from '../../lib/aligned-wall-group'
import { commitAlignedWallsPush } from '../../lib/room-handle-drag'
import { sfxEmitter } from '../../lib/sfx-bus'
import { useLinearDisplay } from '../../lib/use-linear-display'
import { floorplanScreenDirection } from '../../lib/wall-nudge'
import { parseMetricInput } from '../ui/controls/metric-control'

/**
 * Fabrics: under the action bar of a selected wall, or of several walls
 * standing on one line: type a distance, then push the whole line one way or the other,
 * square to it, the walls joined to it following (one undo step). A number
 * typed alone is in the display unit (cm).
 */
export function FloorplanAlignedWallsMove({ group }: { group: AlignedWallGroup }) {
  const i18n = useEditorI18n()
  const locale = useLocale()
  const { displayUnit, parseUnit } = useLinearDisplay('m', 3)
  const [text, setText] = useState('')
  const [error, setError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const plus = floorplanScreenDirection(group.axis)
  const angle = plus ? (Math.atan2(plus[1], plus[0]) * 180) / Math.PI : 0

  const push = (sign: 1 | -1) => {
    const meters = parseMetricInput(text, 'm', { isImperial: false, locale, parseUnit })
    if (meters === null || !Number.isFinite(meters) || Math.abs(meters) < 1e-6) {
      setError(true)
      return
    }
    const done = commitAlignedWallsPush(group.wallIds, group.axis, sign * meters)
    setError(!done)
    if (!done) return
    sfxEmitter.emit('sfx:item-place')
    // Out of the field once moved: Ctrl+Z then undoes the move, not the typing.
    if (document.activeElement === inputRef.current) inputRef.current?.blur()
  }

  const stop = (event: React.SyntheticEvent) => event.stopPropagation()
  const arrow = (turn: number, label: string, sign: 1 | -1) => (
    <button
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent/60"
      onClick={() => push(sign)}
      title={label}
      type="button"
    >
      <span
        aria-hidden
        style={{ display: 'inline-block', transform: `rotate(${angle + turn}deg)` }}
      >
        →
      </span>
    </button>
  )

  return (
    <div
      className="pointer-events-auto mt-1 flex w-max flex-col items-center gap-1 rounded-lg border border-border/50 bg-background/90 text-foreground px-2 py-1.5 shadow-md backdrop-blur-md"
      data-aligned-walls-move
      onKeyDown={stop}
      onPointerDown={stop}
      onPointerUp={stop}
    >
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground text-xs">
          {group.wallIds.length === 1
            ? i18n._({ id: 'editor.alignedWalls.moveOne', message: 'Move the wall' })
            : i18n._({ id: 'editor.alignedWalls.move', message: 'Move walls' })}
        </span>
        {arrow(
          180,
          i18n._({ id: 'editor.alignedWalls.minus', message: 'Move the other way (−)' }),
          -1,
        )}
        <input
          aria-invalid={error || undefined}
          aria-label={i18n._({ id: 'editor.alignedWalls.distance', message: 'Distance' })}
          className={`h-7 w-20 rounded-md border bg-background px-2 text-right text-foreground text-xs tabular-nums caret-foreground outline-none placeholder:text-muted-foreground focus:border-primary ${error ? 'border-red-500' : 'border-border'}`}
          inputMode="decimal"
          onChange={(event) => {
            setText(event.target.value)
            setError(false)
          }}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'Enter') push(1)
          }}
          placeholder="0"
          ref={inputRef}
          value={text}
        />
        <span className="text-muted-foreground text-xs">{displayUnit}</span>
        {arrow(0, i18n._({ id: 'editor.alignedWalls.plus', message: 'Move this way (+)' }), 1)}
      </div>
      {error ? (
        <span className="text-red-500 text-xs">
          {i18n._({
            id: 'editor.alignedWalls.refused',
            message: 'Type a distance the walls can move',
          })}
        </span>
      ) : null}
    </div>
  )
}
