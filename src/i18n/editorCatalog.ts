// Textes de l'éditeur du plan (`src/locales/fr-editor.ts`, tiré de l'unique `fr.po` par `npm run i18n`).
// Importé par l'éditeur et la lecture seule (`src/editor-host/bootstrap.ts`) : l'accueil ne les charge pas.
import { type CompiledTranslationMessages, registerCompiledMessages, setLocale } from '@fabrics/core/i18n'
import { messages } from '../locales/fr-editor'

registerCompiledMessages('fr', '', messages as CompiledTranslationMessages)
// Textes écrits hors d'un composant par les modules (sens d'un escalier sur le plan, M24 ter C5…) : ils
// lisent la langue par défaut, qui restait l'anglais. L'application est en français seulement.
setLocale('fr')
