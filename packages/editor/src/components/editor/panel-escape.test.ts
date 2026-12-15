import { describe, expect, it } from 'vitest'
import { type PanelEscapeContext, shouldEscapeClosePanel } from './panel-escape'

const base: PanelEscapeContext = {
  inOverlay: false,
  inPanel: false,
  typing: false,
  mode: 'select',
  hasSelection: false,
}

describe('shouldEscapeClosePanel', () => {
  it('ne ferme jamais le panneau quand un outil est en main, focus dans le panneau ou non', () => {
    for (const inPanel of [false, true]) {
      expect(shouldEscapeClosePanel({ ...base, mode: 'build', inPanel })).toBe(false)
      expect(shouldEscapeClosePanel({ ...base, mode: 'delete', inPanel })).toBe(false)
      expect(shouldEscapeClosePanel({ ...base, mode: 'terrain-sculpt', inPanel })).toBe(false)
    }
  })

  it('garde le panneau quand la tuile cliquée a le focus et un champ du panneau est actif', () => {
    expect(shouldEscapeClosePanel({ ...base, mode: 'build', inPanel: true, typing: true })).toBe(
      false,
    )
  })

  it('ferme le panneau sur un second Échap, sans outil ni sélection', () => {
    expect(shouldEscapeClosePanel(base)).toBe(true)
  })

  it('laisse Échap désélectionner avant de fermer le panneau', () => {
    expect(shouldEscapeClosePanel({ ...base, hasSelection: true })).toBe(false)
  })

  it('laisse les dialogues, menus et champs hors du panneau garder leur Échap', () => {
    expect(shouldEscapeClosePanel({ ...base, inOverlay: true })).toBe(false)
    expect(shouldEscapeClosePanel({ ...base, inOverlay: true, inPanel: true })).toBe(false)
    expect(shouldEscapeClosePanel({ ...base, typing: true })).toBe(false)
  })

  it('ferme le panneau quand le focus y est, sans outil en main', () => {
    expect(shouldEscapeClosePanel({ ...base, inPanel: true, hasSelection: true })).toBe(true)
  })

  it('ferme le panneau Peinture avec son pinceau', () => {
    expect(shouldEscapeClosePanel({ ...base, mode: 'material-paint' })).toBe(true)
  })
})
