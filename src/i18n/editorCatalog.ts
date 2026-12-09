// Textes de l'éditeur du plan (`src/locales/fr-editor.ts`, tiré de l'unique `fr.po` par `npm run i18n`).
// Importé par l'éditeur et la lecture seule (`src/editor-host/bootstrap.ts`) : l'accueil ne les charge pas.
import { type CompiledTranslationMessages, registerCompiledMessages } from '@fabrics/core/i18n'
import { messages } from '../locales/fr-editor'

registerCompiledMessages('fr', '', messages as CompiledTranslationMessages)
