'use client'

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { defaultI18n, type EditorI18n } from './registry'

const EditorI18nContext = createContext(defaultI18n)

/**
 * Bind a request- or editor-local Fabrics scope to React and Lingui.
 *
 * @experimental Unreleased API; signatures may change before the first i18n release.
 */
export function EditorI18nProvider({ children, i18n }: { children: ReactNode; i18n: EditorI18n }) {
  useEffect(() => i18n.retain(), [i18n])
  return createElement(EditorI18nContext.Provider, { value: i18n }, children)
}

/** @experimental Unreleased API; signatures may change before the first i18n release. */
export function useEditorI18n(): EditorI18n {
  const i18n = useContext(EditorI18nContext)
  useSyncExternalStore(
    i18n.subscribe.bind(i18n),
    i18n.getVersion.bind(i18n),
    i18n.getVersion.bind(i18n),
  )
  return i18n
}

/** @experimental Unreleased API; signatures may change before the first i18n release. */
export function useLocale(): string {
  return useEditorI18n().getLocale()
}
