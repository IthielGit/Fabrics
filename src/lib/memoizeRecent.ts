/**
 * Derniers résultats d'un calcul pur, rendus tant que ses entrées sont les mêmes objets (M24, 24.5).
 *
 * Le plan est immuable : une modification crée un nouveau tableau d'éléments, donc un nouveau calcul.
 * Plusieurs panneaux qui recalculent la même chose sur le même plan (métrés, contrôles, quantitatif,
 * DQE) partagent ainsi un seul calcul. Les résultats rendus ne doivent pas être modifiés par l'appelant.
 *
 * `keys` donne les entrées qui comptent, comparées par identité (`Object.is`).
 */
export function memoizeRecent<A extends unknown[], R>(
  keys: (...args: A) => readonly unknown[],
  compute: (...args: A) => R,
  size = 4,
): (...args: A) => R {
  const entries: { keys: readonly unknown[]; result: R }[] = []
  return (...args: A): R => {
    const current = keys(...args)
    const index = entries.findIndex(
      (entry) => entry.keys.length === current.length && entry.keys.every((key, i) => Object.is(key, current[i])),
    )
    if (index >= 0) {
      const [hit] = entries.splice(index, 1)
      entries.unshift(hit)
      return hit.result
    }
    const result = compute(...args)
    entries.unshift({ keys: current, result })
    if (entries.length > size) entries.pop()
    return result
  }
}
