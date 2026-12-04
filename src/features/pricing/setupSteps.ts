/**
 * Mise en route du DQE (guide du 2026-12-04) : les trois étapes qui relient un plan à des prix, dans
 * l'ordre où il faut les faire, et l'onglet de la bibliothèque de prix où chacune se fait.
 */
export type SetupStepId = 'prices' | 'work' | 'rules'

/** Onglet de la bibliothèque de prix (`/prix?onglet=…`). */
export type SetupTab = 'material' | 'work' | 'rules'

export interface SetupStep {
  id: SetupStepId
  tab: SetupTab
  count: number
  done: boolean
  /** Première étape pas encore faite : celle à faire maintenant. */
  current: boolean
}

/** Étapes de la mise en route, d'après le contenu de la bibliothèque de l'espace. */
export function setupSteps(counts: { priceItems: number; workItems: number; rules: number }): SetupStep[] {
  const raw: Omit<SetupStep, 'current'>[] = [
    { id: 'prices', tab: 'material', count: counts.priceItems, done: counts.priceItems > 0 },
    { id: 'work', tab: 'work', count: counts.workItems, done: counts.workItems > 0 },
    { id: 'rules', tab: 'rules', count: counts.rules, done: counts.rules > 0 },
  ]
  const currentIndex = raw.findIndex((step) => !step.done)
  return raw.map((step, i) => ({ ...step, current: i === currentIndex }))
}

const TABS: readonly string[] = ['material', 'equipment', 'labour', 'work', 'rules', 'members', 'settings', 'journal']

/** Onglet demandé dans l'adresse de la bibliothèque de prix, s'il existe. */
export function libraryTabFromQuery(value: string | null): string | null {
  return value && TABS.includes(value) ? value : null
}
