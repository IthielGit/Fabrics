'use client'

import { useMemo } from 'react'
import { getLinearDisplay } from './linear-display'

/** Shared display/input conversion; values and bounds stay in the stored unit. */
export function useLinearDisplay(unit: string, precision: number, step = 1) {
  return useMemo(() => getLinearDisplay(unit, precision, step), [unit, precision, step])
}
