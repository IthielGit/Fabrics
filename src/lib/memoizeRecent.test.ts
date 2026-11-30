import { describe, expect, it } from 'vitest'
import { memoizeRecent } from './memoizeRecent'

describe('memoizeRecent', () => {
  it('rend le même résultat pour les mêmes objets, recalcule pour un nouvel objet', () => {
    let calls = 0
    const sum = memoizeRecent(
      (list: readonly number[]) => [list],
      (list: readonly number[]) => {
        calls++
        return list.reduce((a, b) => a + b, 0)
      },
    )
    const a = [1, 2, 3]
    expect(sum(a)).toBe(6)
    expect(sum(a)).toBe(6)
    expect(calls).toBe(1)
    // Même contenu, autre tableau (un plan modifié) : nouveau calcul.
    expect(sum([1, 2, 3])).toBe(6)
    expect(calls).toBe(2)
  })

  it('garde plusieurs entrées récentes et oublie la plus ancienne', () => {
    let calls = 0
    const id = memoizeRecent(
      (value: object) => [value],
      (value: object) => {
        calls++
        return value
      },
      2,
    )
    const [a, b, c] = [{}, {}, {}]
    id(a)
    id(b)
    id(a)
    expect(calls).toBe(2)
    id(c) // b, le moins récent, est oublié
    id(a)
    expect(calls).toBe(3)
    id(b)
    expect(calls).toBe(4)
  })
})
