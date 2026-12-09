import { describe, expect, it } from 'vitest'
import { EXTRA_GROUP, WARNING_GROUP } from '../../features/measurements/controls'
import { hasMessage, t } from '../../i18n/t'
import { messages } from '../../locales/fr'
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
        if (!hasMessage(id)) missing.push(id)
      }
    }
    expect(missing).toEqual([])
  })

  it('aucun guide ne parle en m ou en mm (unités : cm, m², m³, depuis le 2026-12-05)', () => {
    const texts = Object.keys(messages)
      .filter((id) => id.startsWith('fabrics.guide.'))
      .map((id) => t(id.slice('fabrics.'.length)))
    expect(texts.filter((text) => /\d\s?(mm|m)\b(?![²³])/.test(text))).toEqual([])
  })
})
