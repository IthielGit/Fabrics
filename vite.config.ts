import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Alias, Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

// Fichiers publics de l'éditeur (icônes, objets, matières, sons, HDRI) : dans `public/`, servis et copiés
// par Vite (M24 bis U9 ; avant : `apps/editor/public`).

// Paquets de Pascal (workspaces npm, M24 bis U2a) : Vite lit directement leurs sources TypeScript, sans
// `build:pascal` ni pré-regroupement. Chaque entrée `exports` d'un paquet (`./dist/x/index.js`) devient un
// alias vers sa source (`./src/x/index.ts`), sous-chemins compris (`@fabrics/core/schema`,
// `@fabrics/viewer/ui`…) : une seule copie de chaque module, en source. Une modification du code de
// Pascal est prise en compte au rechargement de la page, sans `--force`.
const PASCAL_PACKAGES = fileURLToPath(new URL('./packages/', import.meta.url))
const PASCAL_SOURCE_PACKAGES = ['core', 'viewer', 'nodes', 'editor', 'ifc-converter', 'geometry-script', 'mcp']
type ExportTarget = string | { import?: string; default?: string; style?: string }
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, (char) => `\\${char}`)
function pascalSourceAliases(): Alias[] {
  const aliases: Alias[] = []
  for (const dir of PASCAL_SOURCE_PACKAGES) {
    const root = join(PASCAL_PACKAGES, dir)
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      name: string
      exports: Record<string, ExportTarget>
    }
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      const file = typeof target === 'string' ? target : (target.import ?? target.default ?? target.style)
      if (!file) continue
      const specifier = pkg.name + subpath.slice(1)
      const source = join(root, file.replace(/^\.\/dist\//, './src/'))
      if (specifier.includes('*')) {
        // `@fabrics/mcp/tools/*` : Vite complète l'extension (.ts).
        const [before, after] = specifier.split('*')
        aliases.push({
          find: new RegExp(`^${escapeRegExp(before)}(.+)${escapeRegExp(after)}$`),
          replacement: source.replace('*', '$1').replace(/\.js$/, ''),
        })
        continue
      }
      const candidates = /\.(tsx?|css)$/.test(source) ? [source] : ['.ts', '.tsx'].map((ext) => source.replace(/\.js$/, ext))
      const found = candidates.find((candidate) => existsSync(candidate))
      // Sans source (`geometry-script/sandbox`, fabriqué au build de Pascal) : voir geometrySandbox().
      if (found) aliases.push({ find: new RegExp(`^${escapeRegExp(specifier)}$`), replacement: found })
    }
  }
  return aliases
}

// `@fabrics/geometry-script/sandbox` : le programme de compilation des scripts de géométrie, regroupé
// en un seul fichier et fourni sous forme de texte (il est lancé dans un cadre isolé). Pascal le
// fabriquait avec Bun à son build (`scripts/build-sandbox.ts`) ; ici Vite le regroupe au premier import.
const GEOMETRY_SANDBOX = '\0fabrics-geometry-sandbox'
function geometrySandbox(): Plugin {
  return {
    name: 'fabrics-geometry-sandbox',
    resolveId(id) {
      return id === '@fabrics/geometry-script/sandbox' ? GEOMETRY_SANDBOX : null
    },
    async load(id) {
      if (id !== GEOMETRY_SANDBOX) return null
      const { build } = await import('vite')
      const result = await build({
        configFile: false,
        logLevel: 'warn',
        resolve: { alias: pascalSourceAliases() },
        define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
        build: {
          write: false,
          minify: true,
          lib: {
            entry: join(PASCAL_PACKAGES, 'geometry-script/src/sandbox-worker.ts'),
            formats: ['iife'],
            name: 'geometryScriptSandbox',
          },
        },
      })
      const outputs = (Array.isArray(result) ? result : [result]) as { output: { code?: string }[] }[]
      const code = outputs[0]?.output[0]?.code
      if (!code) throw new Error('geometry-script : regroupement du programme isolé impossible')
      return `export const sandboxWorkerSource = ${JSON.stringify(code)}\n`
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Cache des modules préparés : un autre dossier pour le serveur de mesure (`scripts/measure-load.mjs`),
  // afin de ne pas refaire celui du `npm run dev` de l'utilisateur.
  cacheDir: process.env.FABRICS_VITE_CACHE ?? 'node_modules/.vite',
  plugins: [react(), tailwindcss(), geometrySandbox()],
  resolve: {
    // Paquets de Pascal : `next/image` → simple <img>, sans serveur Next.js.
    alias: [
      { find: 'next/image', replacement: fileURLToPath(new URL('./src/pascal/NextImageShim.tsx', import.meta.url)) },
      {
        find: /^next\/dist\/shared\/lib\/(image-config|image-config-context\.shared-runtime|match-remote-pattern)$/,
        replacement: fileURLToPath(new URL('./src/pascal/NextInternalsShim.ts', import.meta.url)),
      },
      // Sources des paquets de Pascal (`@fabrics/core`, `/i18n`, `/schema`, viewer, nodes, editor…).
      ...pascalSourceAliases(),
      // Fichiers WebAssembly de web-ifc (M22, import IFC), dépendance de Pascal.
      {
        find: /^web-ifc\/(web-ifc(?:-mt)?\.wasm)(\?.*)?$/,
        replacement: `${fileURLToPath(new URL('./node_modules/web-ifc/', import.meta.url))}$1$2`,
      },
      // Coque de l'éditeur (barre de vue, onglet Construire, réalité virtuelle) : `src/components/editor-shell/`.
      {
        find: /^@shell\/(.*)$/,
        replacement: `${fileURLToPath(new URL('./src/components/editor-shell/', import.meta.url))}$1`,
      },
      // Modules d'extension (arbres, environnement, piscine, réalité virtuelle…, M19 A5, U2b) : plugins/.
      {
        find: /^@fabrics\/plugin-webxr\/editor$/,
        replacement: fileURLToPath(new URL('./plugins/plugin-webxr/src/integrations/editor/index.ts', import.meta.url)),
      },
      {
        find: /^@fabrics\/plugin-([a-z-]+)$/,
        replacement: `${fileURLToPath(new URL('./plugins/', import.meta.url))}plugin-$1/src/index.ts`,
      },
    ],
    // Une seule copie de React et de three, comme l'impose Pascal (next.config.ts de son application).
    dedupe: ['react', 'react-dom', 'three', '@react-three/fiber'],
  },
  // collab-server/ a ses propres dépendances et ses propres tests (npm test dans ce dossier).
  // packages/, apps/, plugins/, tooling/ et scripts/i18n* : leurs tests tournent avec `npm run test:modules` (vitest.modules.config.ts).
  // `tmp/` : brouillons hors de Git (jamais lancés par la CI).
  test: { exclude: [...configDefaults.exclude, 'collab-server/**', 'packages/**', 'plugins/**', 'tooling/**', 'tmp/**'] },
})
