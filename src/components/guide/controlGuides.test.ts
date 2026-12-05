import { describe, expect, it } from 'vitest'
import { EXTRA_GROUP, WARNING_GROUP } from '../../features/measurements/controls'
import { fabricsFr } from '../../i18n/fabricsMessages'
import { controlGuideContent } from './controlGuides'

describe('guides des points de l’onglet Contrôles', () => {
  it('chaque contrôle a un guide (le mur sans composition a le sien)', () => {
    const kinds = [...Object.keys(WARNING_GROUP).filter((kind) => kind !== 'wallNoMaterial'), ...Object.keys(EXTRA_GROUP)]
    expect(Object.keys(controlGuideContent).sort()).toEqual(kinds.sort())
  })

  it('chaque texte d’un guide existe en français', () => {
    const missing: string[] = []
    for (const content of Object.values(controlGuideContent)) {
      for (const id of [content.title, content.why, content.where, ...content.how]) {
        if (!(id in fabricsFr)) missing.push(id)
      }
    }
    expect(missing).toEqual([])
  })

  it('aucun guide ne parle en m ou en mm (unités : cm, m², m³, depuis le 2026-12-05)', () => {
    const texts = Object.entries(fabricsFr)
      .filter(([id]) => id.startsWith('guide.'))
      .map(([, parts]) => (parts as readonly unknown[]).filter((part) => typeof part === 'string').join(''))
    expect(texts.filter((text) => /\d\s?(mm|m)\b(?![²³])/.test(text))).toEqual([])
  })
})
