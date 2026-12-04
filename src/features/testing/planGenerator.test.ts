/**
 * M24, 24.4 — tests par propriétés (graines fixes, sans bibliothèque) : sur des plans tirés au hasard,
 * les métrés ne dépendent ni de l'ordre des éléments ni de la position du plan ; les plans générés sont
 * reproductibles et sans avertissement.
 */
import { describe, expect, it } from 'vitest'
import { computeBuildingMeasurements } from '../measurements/measurements'
import { computeQuantities } from '../measurements/quantities/quantitySet'
import { metresWarnings } from '../measurements/warnings'
import { generatePlan, shufflePlan, translatePlan } from './planGenerator'

const SEEDS = [1, 7, 42, 2024, 99991]
/** Valeurs arrondies au mm² / mm³ : l'ordre des additions ne change que le dernier chiffre flottant. */
const round = (value: number) => Math.round(value)

function totals(document: ReturnType<typeof generatePlan>) {
  const t = computeBuildingMeasurements(document).total.totals
  return { rooms: round(t.roomArea), walls: round(t.wallLength), wallNet: round(t.wallNetArea), openings: round(t.openingsArea), doors: t.doors, windows: t.windows }
}

function quantityTotals(document: ReturnType<typeof generatePlan>) {
  const sums = new Map<string, number>()
  for (const q of computeQuantities({ document }).geometric) sums.set(q.code, (sums.get(q.code) ?? 0) + q.value)
  return Object.fromEntries([...sums].map(([code, value]) => [code, Math.round(value / 1000)]).sort())
}

describe('générateur de plans d’essai', () => {
  it('même graine = même plan ; graine différente = autre plan', () => {
    expect(generatePlan({ seed: 3, elements: 300 })).toEqual(generatePlan({ seed: 3, elements: 300 }))
    expect(generatePlan({ seed: 3, elements: 300 })).not.toEqual(generatePlan({ seed: 4, elements: 300 }))
  })

  it.each([1000, 5000, 10000])('au moins %i éléments, répartis en niveaux de 2 500 au plus', (count) => {
    const plan = generatePlan({ seed: 1, elements: count })
    expect(plan.elements.length).toBeGreaterThanOrEqual(count)
    expect(plan.elements.length).toBeLessThan(count * 1.25)
    for (const level of plan.levels ?? []) expect(plan.elements.filter((el) => el.levelId === level.id).length).toBeLessThanOrEqual(2600)
    expect(new Set(plan.elements.map((el) => el.id)).size).toBe(plan.elements.length)
  })

  it.each(SEEDS)('graine %i : plan cohérent, sans aucun avertissement', (seed) => {
    const plan = generatePlan({ seed, elements: 200 })
    expect(metresWarnings(plan, computeBuildingMeasurements(plan))).toEqual([])
  })
})

describe('propriétés des métrés (plans tirés au hasard)', () => {
  it.each(SEEDS)('graine %i : réordonner les éléments ne change aucun total', (seed) => {
    const plan = generatePlan({ seed, elements: 200 })
    const shuffled = shufflePlan(plan, seed + 1)
    expect(totals(shuffled)).toEqual(totals(plan))
    expect(quantityTotals(shuffled)).toEqual(quantityTotals(plan))
  })

  it.each(SEEDS)('graine %i : déplacer tout le plan ne change aucun total', (seed) => {
    const plan = generatePlan({ seed, elements: 200 })
    const moved = translatePlan(plan, 123_450, -67_890)
    expect(totals(moved)).toEqual(totals(plan))
    expect(quantityTotals(moved)).toEqual(quantityTotals(plan))
  })

  it.each(SEEDS)('graine %i : surface des pièces = somme des cases moins les murs (contrôle indépendant)', (seed) => {
    const plan = generatePlan({ seed, elements: 200 })
    const expected = plan.elements
      .filter((el) => el.type === 'room')
      .reduce((sum, el) => {
        const [x0, y0, x1, , , y1] = (el as { points: number[] }).points
        return sum + (x1 - x0) * (y1 - y0)
      }, 0)
    expect(round(computeBuildingMeasurements(plan).total.totals.roomArea)).toBe(expected)
  })
})
