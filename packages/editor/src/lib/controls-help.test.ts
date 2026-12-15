import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  CONTROLS_HELP_STORAGE_KEY,
  controlsHelpPositionFromPixels,
  DEFAULT_CONTROLS_HELP_PREFS,
  parseControlsHelpPrefs,
  serializeControlsHelpPrefs,
} from './controls-help'

describe('parseControlsHelpPrefs', () => {
  test('fermée et à sa place par défaut sans rien d’enregistré', () => {
    expect(parseControlsHelpPrefs(null)).toEqual(DEFAULT_CONTROLS_HELP_PREFS)
    expect(parseControlsHelpPrefs('')).toEqual(DEFAULT_CONTROLS_HELP_PREFS)
    expect(DEFAULT_CONTROLS_HELP_PREFS).toEqual({ open: false, position: null })
  })

  test('relit ce qui a été enregistré', () => {
    const prefs = { open: true, position: { x: 0.25, y: 0.5 } }
    expect(parseControlsHelpPrefs(serializeControlsHelpPrefs(prefs))).toEqual(prefs)
  })

  test('une valeur abîmée retombe sur la valeur par défaut', () => {
    expect(parseControlsHelpPrefs('{oops')).toEqual(DEFAULT_CONTROLS_HELP_PREFS)
    expect(parseControlsHelpPrefs('42')).toEqual(DEFAULT_CONTROLS_HELP_PREFS)
    expect(parseControlsHelpPrefs('{"open":"yes"}')).toEqual(DEFAULT_CONTROLS_HELP_PREFS)
    expect(parseControlsHelpPrefs('{"open":true,"position":{"x":"a","y":0}}')).toEqual({
      open: true,
      position: null,
    })
  })

  test('borne une position hors de la zone', () => {
    expect(parseControlsHelpPrefs('{"open":false,"position":{"x":-1,"y":3}}')).toEqual({
      open: false,
      position: { x: 0, y: 1 },
    })
  })
})

describe('position en fraction de la zone', () => {
  const area = { width: 1000, height: 500 }
  const panel = { width: 200, height: 100 }

  test('coin haut-gauche en fraction de la zone', () => {
    expect(controlsHelpPositionFromPixels(300, 200, area, panel)).toEqual({ x: 0.3, y: 0.4 })
  })

  test('garde le panneau entier dans la zone', () => {
    expect(controlsHelpPositionFromPixels(950, 480, area, panel)).toEqual({ x: 0.8, y: 0.8 })
    expect(controlsHelpPositionFromPixels(-50, -10, area, panel)).toEqual({ x: 0, y: 0 })
  })

  test('zone vide ou plus petite que le panneau : collé en haut à gauche', () => {
    expect(controlsHelpPositionFromPixels(10, 10, { width: 0, height: 0 }, panel)).toEqual({
      x: 0,
      y: 0,
    })
    expect(controlsHelpPositionFromPixels(40, 40, { width: 100, height: 50 }, panel)).toEqual({
      x: 0,
      y: 0,
    })
  })
})

describe('useControlsHelp', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  afterEach(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })

  const load = () => {
    vi.resetModules()
    return import('./controls-help')
  }

  test('ouverte et déplacée, elle se retrouve ainsi au rechargement', async () => {
    const values = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
      },
    })
    const first = await load()
    expect(first.useControlsHelp.getState().open).toBe(false)
    first.useControlsHelp.getState().setOpen(true)
    first.useControlsHelp.getState().setPosition({ x: 0.1, y: 0.2 })
    expect(values.has(CONTROLS_HELP_STORAGE_KEY)).toBe(true)
    const second = (await load()).useControlsHelp.getState()
    expect(second.open).toBe(true)
    expect(second.position).toEqual({ x: 0.1, y: 0.2 })
  })

  test('sans stockage utilisable, fermée et le choix marche quand même', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('blocked')
        },
        setItem: () => {
          throw new Error('blocked')
        },
      },
    })
    const { useControlsHelp } = await load()
    expect(useControlsHelp.getState().open).toBe(false)
    useControlsHelp.getState().setOpen(true)
    expect(useControlsHelp.getState().open).toBe(true)
  })
})
