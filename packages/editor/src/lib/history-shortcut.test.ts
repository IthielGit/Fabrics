import { describe, expect, test } from 'vitest'
import { historyShortcutDirection, isHistoryShortcut } from './history'

const key = (k: string, mods: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {}) => ({
  key: k,
  ctrlKey: mods.ctrlKey ?? false,
  metaKey: mods.metaKey ?? false,
  shiftKey: mods.shiftKey ?? false,
})

describe('history shortcuts (single table, shared with the Visuel editor)', () => {
  test('Ctrl+Z undoes, Ctrl+Y and Ctrl+Shift+Z redo', () => {
    expect(historyShortcutDirection(key('z', { ctrlKey: true }))).toBe('undo')
    expect(historyShortcutDirection(key('y', { ctrlKey: true }))).toBe('redo')
    expect(historyShortcutDirection(key('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo')
    expect(historyShortcutDirection(key('Y', { ctrlKey: true }))).toBe('redo')
    expect(historyShortcutDirection(key('z', { metaKey: true }))).toBe('undo')
  })

  test('other keys are not history shortcuts', () => {
    expect(historyShortcutDirection(key('z'))).toBeNull()
    expect(historyShortcutDirection(key('y'))).toBeNull()
    expect(historyShortcutDirection(key('c', { ctrlKey: true }))).toBeNull()
    expect(historyShortcutDirection(key('Y', { ctrlKey: true, shiftKey: true }))).toBeNull()
    expect(isHistoryShortcut(key('y', { ctrlKey: true }) as KeyboardEvent)).toBe(true)
  })
})
