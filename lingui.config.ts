import type { LinguiConfig } from '@lingui/conf'
import { formatter } from '@lingui/format-po'

// Un seul catalogue : le français (ADR 0008, D86). Tous les textes de l'interface y sont, ceux de
// l'application (`fabrics.*`) comme ceux de l'éditeur (`editor.*`, `viewer.*`…). Après une
// modification de `src/locales/fr.po` : `npm run i18n` (compile `src/locales/fr.ts`).
const config: LinguiConfig = {
  catalogs: [{ path: 'src/locales/{locale}', include: ['src', 'packages'] }],
  compileNamespace: 'ts',
  fallbackLocales: false,
  format: formatter({ explicitIdAsDefault: true, lineNumbers: false, origins: false }),
  locales: ['fr'],
  orderBy: 'messageId',
  sourceLocale: 'fr',
}

export default config
