// Textes de l'interface : un seul catalogue Lingui en français (`src/locales/fr.po`, ADR 0008, D86).
// `t('home.title')` lit `fabrics.home.title` ; `t('levels.floorName', { level: 2 })` remplace une variable.
// Utilisable partout (composants, fonctions pures, exports) : la langue est fixe.
import { type CompiledTranslationMessages, createI18n, registerCompiledMessages } from '@fabrics/core/i18n'
import { messages } from '../locales/fr'

registerCompiledMessages('fr', '', messages as CompiledTranslationMessages)

/** Langue de toute l'application (l'éditeur et Fabrics partagent la même). */
export const appI18n = createI18n({ locale: 'fr' })

/** Identifiant d'un texte de l'application, sans le préfixe `fabrics.` (vérifié par `catalog.test.ts`). */
export type MessageId = string
export type MessageValues = Record<string, string | number>

/** Texte de l'application en français. */
export function t(id: MessageId, values?: MessageValues): string {
  return appI18n._(`fabrics.${id}`, values)
}

/** Liste de textes rangés `id.0`, `id.1`… (paragraphes, conseils, mots-clés). */
export function tList(id: MessageId): string[] {
  const list: string[] = []
  const messages = appI18n.i18n.messages
  while (Object.hasOwn(messages, `fabrics.${id}.${list.length}`)) list.push(t(`${id}.${list.length}`))
  return list
}

/** Vrai si le catalogue contient ce texte. */
export function hasMessage(id: MessageId): boolean {
  return Object.hasOwn(appI18n.i18n.messages, `fabrics.${id}`)
}
