import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { describeSaveIndicator, queueJustEmptied, SAVE_INDICATOR_MESSAGE_IDS, type SaveIndicatorInput } from './saveIndicator'

const base: SaveIndicatorInput = { saveStatus: 'saved', pending: 0, browserOnline: true, signedIn: true, justResumed: false }
const view = (patch: Partial<SaveIndicatorInput>) => describeSaveIndicator({ ...base, ...patch })

describe('témoin d’enregistrement (UX-03)', () => {
  it('connecté, réseau présent, rien en attente : « Enregistré » dans le compte', () => {
    expect(view({})).toEqual({ state: 'saved', tone: 'neutral', label: { id: 'editor.saved' }, hintId: 'save.hint.cloud' })
    expect(view({ saveStatus: 'saving' })).toMatchObject({ state: 'saving', label: { id: 'editor.saving' } })
  })

  it('sans compte : « Enregistré » dans ce navigateur, même sans réseau', () => {
    expect(view({ signedIn: false })).toMatchObject({ state: 'saved', hintId: 'save.hint.local' })
    expect(view({ signedIn: false, browserOnline: false })).toMatchObject({ state: 'saved', hintId: 'save.hint.local' })
  })

  it('hors ligne : le nombre vient de la vraie file d’attente, zéro compris', () => {
    expect(view({ browserOnline: false, pending: 2 })).toEqual({
      state: 'offline',
      tone: 'warning',
      label: { id: 'save.offline', values: { count: 2 } },
      hintId: 'save.hint.offline',
    })
    expect(view({ browserOnline: false }).label).toEqual({ id: 'save.offline', values: { count: 0 } })
    // Un enregistrement vers l'appareil en cours n'efface pas l'information « hors ligne ».
    expect(view({ browserOnline: false, saveStatus: 'saving', pending: 1 }).state).toBe('offline')
  })

  it('réseau revenu, envois en attente : reprise explicite, puis « Tout est envoyé », puis « Enregistré »', () => {
    expect(view({ pending: 1 })).toMatchObject({ state: 'resuming', label: { id: 'save.resuming', values: { count: 1 } }, hintId: 'save.hint.resuming' })
    expect(queueJustEmptied(1, 0)).toBe(true)
    expect(view({ justResumed: true })).toMatchObject({ state: 'synced', tone: 'ok', label: { id: 'save.synced' } })
    expect(view({ justResumed: false }).state).toBe('saved')
    expect(queueJustEmptied(0, 0)).toBe(false)
    expect(queueJustEmptied(2, 1)).toBe(false)
  })

  it('un refus d’enregistrement prime sur tout le reste', () => {
    expect(view({ saveStatus: 'error', browserOnline: false, pending: 3 })).toMatchObject({ state: 'error', tone: 'error', label: { id: 'editor.saveError' } })
  })

  it('chaque texte du témoin existe dans fr.po', () => {
    const po = readFileSync(resolve(__dirname, '../../locales/fr.po'), 'utf8')
    const ids = new Set([...po.matchAll(/^msgid "fabrics\.([^"]+)"\r?$/gm)].map((match) => match[1]))
    const missing = SAVE_INDICATOR_MESSAGE_IDS.filter((id) => !ids.has(id))
    expect(missing).toEqual([])
  })
})
