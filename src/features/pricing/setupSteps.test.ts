import { describe, expect, it } from 'vitest'
import { libraryTabFromQuery, setupSteps } from './setupSteps'

describe('setupSteps : mise en route du DQE', () => {
  it('bibliothèque vide : tout à faire, on commence par les prix', () => {
    const steps = setupSteps({ priceItems: 0, workItems: 0, rules: 0 })
    expect(steps.map((s) => [s.id, s.tab, s.done, s.current])).toEqual([
      ['prices', 'material', false, true],
      ['work', 'work', false, false],
      ['rules', 'rules', false, false],
    ])
  })

  it('prix et postes saisis : il reste les règles', () => {
    const steps = setupSteps({ priceItems: 120, workItems: 35, rules: 0 })
    expect(steps.filter((s) => s.current).map((s) => s.id)).toEqual(['rules'])
    expect(steps[0]).toMatchObject({ done: true, count: 120 })
  })

  it('tout est fait : aucune étape en cours', () => {
    expect(setupSteps({ priceItems: 1, workItems: 1, rules: 1 }).some((s) => s.current)).toBe(false)
  })
})

describe('libraryTabFromQuery', () => {
  it('garde un onglet connu, ignore le reste', () => {
    expect(libraryTabFromQuery('rules')).toBe('rules')
    expect(libraryTabFromQuery('n-importe-quoi')).toBeNull()
    expect(libraryTabFromQuery(null)).toBeNull()
  })
})
