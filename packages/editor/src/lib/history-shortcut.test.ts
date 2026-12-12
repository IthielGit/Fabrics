import { describe, expect, test } from 'vitest'
import { historyShortcutDirection, isHistoryShortcut, ownsHistoryShortcut } from './history'

/** A focused element as `ownsHistoryShortcut` reads it (no DOM needed). */
const focused = (tagName: string, extra: { type?: string; inDialog?: boolean; readOnly?: boolean; editable?: boolean } = {}) =>
  ({
    tagName,
    type: extra.type,
    readOnly: extra.readOnly ?? false,
    isContentEditable: extra.editable ?? false,
    closest: (selector: string) => (extra.inDialog && selector.includes('dialog') ? {} : null),
  }) as unknown as EventTarget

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

  test('only text fields and dialogs keep Ctrl+Z / Ctrl+Y for themselves', () => {
    // The plan is undone after a change made with the mouse in a panel.
    expect(ownsHistoryShortcut(focused('SELECT'))).toBe(false)
    expect(ownsHistoryShortcut(focused('INPUT', { type: 'checkbox' }))).toBe(false)
    expect(ownsHistoryShortcut(focused('INPUT', { type: 'range' }))).toBe(false)
    expect(ownsHistoryShortcut(focused('BUTTON'))).toBe(false)
    expect(ownsHistoryShortcut(focused('BODY'))).toBe(false)
    expect(ownsHistoryShortcut(null)).toBe(false)
    // Text being typed keeps its own undo.
    expect(ownsHistoryShortcut(focused('INPUT', { type: 'text' }))).toBe(true)
    expect(ownsHistoryShortcut(focused('INPUT', { type: 'number' }))).toBe(true)
    expect(ownsHistoryShortcut(focused('TEXTAREA'))).toBe(true)
    expect(ownsHistoryShortcut(focused('DIV', { editable: true }))).toBe(true)
    expect(ownsHistoryShortcut(focused('INPUT', { type: 'text', readOnly: true }))).toBe(false)
    // A dialog (export, share…) never undoes the plan behind it.
    expect(ownsHistoryShortcut(focused('BUTTON', { inDialog: true }))).toBe(true)
  })
})
