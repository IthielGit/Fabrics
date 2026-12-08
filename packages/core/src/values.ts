/**
 * Structural equality of plain data (JSON-like values): arrays element by element, objects key by
 * key whatever their order, and a key holding `undefined` counts as absent (JSON drops it); `0`
 * and `-0` are equal (JSON writes both as 0), and so are two `NaN`. The one copy (M24 bis U5e,
 * B14), for the scene, its patches and their compensation, version comparison and the collaboration.
 * Kept in its own entry point (`@fabrics/core/values`) so the home page can use it without loading
 * the engine.
 */
export function sameValue(left: unknown, right: unknown): boolean {
  if (left === right || Object.is(left, right)) return true
  if (typeof left !== typeof right || left === null || right === null) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameValue(value, right[index]))
    )
  }
  if (typeof left !== 'object') return false
  const a = left as Record<string, unknown>
  const b = right as Record<string, unknown>
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) if (!sameValue(a[key], b[key])) return false
  return true
}
