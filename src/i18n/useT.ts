import { useEditorI18n } from '@fabrics/core/i18n'
import { useMemo } from 'react'
import type { MessageId, MessageValues } from './t'

export type Translate = (id: MessageId, values?: MessageValues) => string

/** `const t = useT()` puis `t('home.title')` ; `t('home.noSearchResult', { query })` pour une variable. */
export function useT(): Translate {
  const scope = useEditorI18n()
  return useMemo<Translate>(() => (id, values) => scope._(`fabrics.${id}`, values), [scope])
}
