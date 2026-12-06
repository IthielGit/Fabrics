import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

/**
 * Tests des modules (`packages/*`, `apps/editor`, `plugins/*`, `scripts/i18n*`) sous Vitest
 * (M24 bis, U3 : remplace `bun test`). `npm run test:modules`. Mêmes alias que l'application : chaque
 * `@fabrics/*` est lu dans ses sources. Un projet par module, pour garder ses fichiers de préparation.
 */
const SETUP = './tooling/vitest/setup.ts'
// Les IFC d'exemple ne servent qu'aux tests locaux (leur README l'exige) : sans eux, on saute les
// fichiers de tests qui les lisent.
const IFC_TESTS = 'packages/ifc-converter/tests'
const ifcSampleTests = existsSync('fixtures/ifc-samples/01-duplex.ifc')
  ? []
  : readdirSync(IFC_TESTS).filter((f) => f.endsWith('.test.ts') && readFileSync(`${IFC_TESTS}/${f}`, 'utf8').includes('ifc-samples')).map((f) => `tests/${f}`)

const module = (name: string, root: string, include: string[], setupFiles: string[] = [], skip: string[] = []) => ({
  extends: true as const,
  test: {
    name,
    root,
    include,
    exclude: [...configDefaults.exclude, '**/__fixtures__/**', '**/*.bench.*', ...skip],
    setupFiles: [`${process.cwd()}/${SETUP.slice(2)}`, ...setupFiles],
  },
})

export default mergeConfig(
  viteConfig,
  defineConfig({
    // `import … from 'bun'` dans quelques tests : versions Node de ces fonctions.
    resolve: { alias: [{ find: /^bun$/, replacement: `${process.cwd()}/tooling/vitest/bun-compat.ts` }] },
    test: {
      // 20 s : sous Vitest, le premier import d’un gros module (transformé à la volée) compte dans le test.
      testTimeout: 20_000,
      // Bibliothèques 3D en CommonJS (`@react-three/*`, drei…) : traitées par Vite pour qu'elles prennent
      // leur version ESM et la même copie de three que le code (Node leur donnerait three en CommonJS).
      server: { deps: { inline: [/@react-three\//, /three-stdlib/, /suspend-react/, /troika-/, /maath/, /meshline/, /three-mesh-bvh/, /@pmndrs\//] } },
      projects: [
        module('@fabrics/cli', 'packages/cli', ['src/**/*.test.{ts,tsx}']),
        module('@fabrics/core', 'packages/core', ['src/**/*.test.{ts,tsx}'], ['./test-setup.ts']),
        module('@fabrics/editor', 'packages/editor', ['src/**/*.test.{ts,tsx}']),
        module('@fabrics/geometry-script', 'packages/geometry-script', ['**/*.test.{ts,tsx}']),
        module('@fabrics/ifc-converter', 'packages/ifc-converter', ['tests/**/*.test.{ts,tsx}'], [], ifcSampleTests),
        module('@fabrics/mcp', 'packages/mcp', ['**/*.test.{ts,tsx}']),
        module('@fabrics/nodes', 'packages/nodes', ['**/*.test.{ts,tsx}'], ['./test-setup.ts']),
        module('@fabrics/viewer', 'packages/viewer', ['src/**/*.test.{ts,tsx}']),
        module('apps/editor', 'apps/editor', ['lib/**/*.test.{ts,tsx}', 'proxy.test.ts']),
        // Les tests de géométrie des extensions (sanitaires…) parcourent toutes les tailles : 60 s.
        { ...module('plugins', 'plugins', ['**/*.test.{ts,tsx}']), test: { ...module('plugins', 'plugins', ['**/*.test.{ts,tsx}']).test, testTimeout: 60_000 } },
        module('scripts', 'scripts', ['i18n*.test.ts']),
        module('tooling', 'tooling', ['**/*.test.ts']),
      ],
    },
  }),
)
