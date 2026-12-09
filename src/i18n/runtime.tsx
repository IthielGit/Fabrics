import { EditorI18nProvider } from '@fabrics/core/i18n'
import type { ReactNode } from 'react'
import { appI18n } from './t'

/** Fournit la langue française à tout l'arbre (l'éditeur et Fabrics partagent la même instance). */
export function I18nProvider({ children }: { children: ReactNode }) {
  return <EditorI18nProvider i18n={appI18n}>{children}</EditorI18nProvider>
}
