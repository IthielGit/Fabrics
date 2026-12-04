import type { ControlItem, ExtraControl } from '../../features/measurements/controls'
import type { Translate } from '../../i18n/useT'
import { metresWarningAdvice, metresWarningText } from './metresWarningText'

function extraText(extra: ExtraControl, t: Translate): { text: string; advice: string } {
  switch (extra.kind) {
    case 'duplicateId':
      return { text: t('controls.duplicateId.text', { count: extra.count, id: extra.id }), advice: t('controls.duplicateId.advice') }
    case 'dqeUncovered':
      return { text: t('controls.dqeUncovered.text', { count: extra.elementIds.length }), advice: t('controls.dqeUncovered.advice') }
    case 'dqeNoPrice':
      return { text: t('controls.dqeNoPrice.text', { count: extra.count }), advice: t('controls.dqeNoPrice.advice') }
    case 'dqeProvisional':
      return { text: t('controls.dqeProvisional.text', { count: extra.count }), advice: t('controls.dqeProvisional.advice') }
    case 'dqeRules':
      return { text: t('controls.dqeRules.text', { count: extra.count }), advice: t('controls.dqeRules.advice') }
  }
}

/** Phrase d'un point de l'onglet « Contrôles » (ce qui ne va pas). */
export function controlText(item: ControlItem, t: Translate): string {
  return item.source === 'plan' ? metresWarningText(item.warning) : extraText(item.extra, t).text
}

/** Phrase « que faire » d'un point de l'onglet « Contrôles ». */
export function controlAdvice(item: ControlItem, t: Translate): string {
  return item.source === 'plan' ? metresWarningAdvice(item.warning) : extraText(item.extra, t).advice
}
