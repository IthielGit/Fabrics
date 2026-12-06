// Préparation commune des tests des modules (M24 bis, U3).
// 1. Fonctions des navigateurs que bun fournissait et Node non (`reportError`, `dispatchEvent`…).
// 2. Comparateurs propres à bun repris par les tests des modules (M24 bis, U3) : `toStartWith`,
// `toEndWith`, `toBeTrue`, `toBeFalse`, `toBeString`, `toBeNumber`, `toBeArray`, `toBeFunction`.
import { expect } from 'vitest'

const g = globalThis as Record<string, unknown>
g.reportError ??= (error: unknown) => {
  console.error(error)
}
if (typeof g.dispatchEvent !== 'function') {
  const target = new EventTarget()
  g.addEventListener = target.addEventListener.bind(target)
  g.removeEventListener = target.removeEventListener.bind(target)
  g.dispatchEvent = target.dispatchEvent.bind(target)
}

function check(pass: boolean, what: string, received: unknown) {
  return {
    pass,
    message: () => `attendu ${pass ? 'pas ' : ''}${what}, reçu ${JSON.stringify(received)}`,
  }
}

expect.extend({
  toStartWith: (received: unknown, prefix: string) =>
    check(typeof received === 'string' && received.startsWith(prefix), `une chaîne commençant par ${JSON.stringify(prefix)}`, received),
  toEndWith: (received: unknown, suffix: string) =>
    check(typeof received === 'string' && received.endsWith(suffix), `une chaîne finissant par ${JSON.stringify(suffix)}`, received),
  toBeTrue: (received: unknown) => check(received === true, 'true', received),
  toBeFalse: (received: unknown) => check(received === false, 'false', received),
  toBeString: (received: unknown) => check(typeof received === 'string', 'une chaîne', received),
  toBeNumber: (received: unknown) => check(typeof received === 'number', 'un nombre', received),
  toBeArray: (received: unknown) => check(Array.isArray(received), 'un tableau', received),
  toBeFunction: (received: unknown) => check(typeof received === 'function', 'une fonction', received),
})

interface BunMatchers<R = unknown> {
  toStartWith(prefix: string): R
  toEndWith(suffix: string): R
  toBeTrue(): R
  toBeFalse(): R
  toBeString(): R
  toBeNumber(): R
  toBeArray(): R
  toBeFunction(): R
}

declare module 'vitest' {
  interface Matchers<T = any> extends BunMatchers<T> {}
}
