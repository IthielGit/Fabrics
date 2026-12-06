// Règles d'architecture des modules qui ne tiennent pas dans oxlint (M24 bis, U3 : reprises des
// règles « grit » de Biome, retiré).
import { globSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect, test } from 'vitest'

const ROOT = join(import.meta.dirname, '..', '..')
const files = (patterns: string[]) =>
  patterns
    .flatMap((pattern) => globSync(pattern, { cwd: ROOT }))
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => !/\.test\.tsx?$/.test(path) && !path.includes('node_modules') && !path.includes('/__fixtures__/'))

/**
 * Les opérations partagées lisent une scène détachée qui note tout ce qu'elles lisent : parcourir
 * tout `nodes` ou `collections` note une lecture de chaque élément, et tout élément créé entre-temps
 * fait conflit. On choisit donc avec `queryNodes` / `queryCollections`. Une opération qui doit
 * vraiment tout lire le dit dans un commentaire `// scene-read-all: <raison>` juste au-dessus.
 */
test('les opérations partagées ne parcourent pas toute la scène sans le dire', () => {
  const scoped = files([
    'packages/core/src/agent-operations/**/*.ts',
    'packages/core/src/services/port-connectivity.ts',
    'packages/nodes/src/duct-segment/*-operation.ts',
    'packages/nodes/src/pipe-segment/*-operation.ts',
    'packages/nodes/src/pipe-segment/collar-connection.ts',
    'packages/nodes/src/shared/auto-offset-tag.ts',
    'packages/nodes/src/shared/automatic-run-end-cap.ts',
  ])
  expect(scoped.length).toBeGreaterThan(20)
  const offenders: string[] = []
  for (const path of scoped) {
    const lines = readFileSync(join(ROOT, path), 'utf8').split('\n')
    lines.forEach((line, index) => {
      if (!/\bObject\.(?:values|keys|entries)\((?:nodes|scene\.nodes|scene\.collections)\)/.test(line)) return
      if (/scene-read-all:/.test(lines[index - 1] ?? '')) return
      offenders.push(`${path}:${index + 1}`)
    })
  }
  expect(offenders).toEqual([])
})

/**
 * Les tests importent un autre module par ce qu'il exporte, jamais par `../../<module>/src/…`.
 * Cliquet : les écarts déjà là sont listés ; aucun nouveau n'entre.
 */
test('les tests ne lisent pas les sources d’un autre module par chemin relatif', () => {
  const tests = ['packages', 'plugins', 'apps']
    .flatMap((group) => globSync(`${group}/**/*.test.{ts,tsx}`, { cwd: ROOT }))
    .concat(globSync('packages/*/src/**/__tests__/**/*.{ts,tsx}', { cwd: ROOT }))
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => !path.includes('node_modules'))
    .filter((path) => !path.endsWith('nodes/src/__tests__/harness.tsx') && !path.endsWith('nodes/src/__tests__/editor-scene.tsx'))
  const found = new Set<string>()
  for (const path of tests) {
    const source = readFileSync(join(ROOT, path), 'utf8')
    if (/(?:from\s*|import\()\s*['"](?:\.\.\/)+[\w-]+\/src(?:\/[^'"]*)?['"]/.test(source)) found.add(relative(ROOT, join(ROOT, path)).replaceAll('\\', '/'))
  }
  const known = new Set(JSON.parse(readFileSync(join(ROOT, 'baseline/unified/cross-module-src-in-tests.json'), 'utf8')) as string[])
  const added = [...found].filter((path) => !known.has(path)).sort()
  expect(added).toEqual([])
})
