import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { cpSync, createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Alias, Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

// Fichiers publics de Pascal (icônes, objets, matières, sons, HDRI) : son code les demande à la racine
// du site (`/icons/…`, `/material/…`). Servis depuis `packages/pascal/apps/editor/public` en
// développement, copiés dans `dist` au build : pas de doublon de 29 Mo dans le dépôt (M19 A2).
const PASCAL_PUBLIC = fileURLToPath(new URL('./packages/pascal/apps/editor/public', import.meta.url))
const PASCAL_PUBLIC_DIRS = ['icons', 'items', 'material', 'audios', 'hdri', 'demos', 'fonts']
const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.json': 'application/json', '.ttf': 'font/ttf', '.woff': 'font/woff',
  '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream',
}
function pascalPublicFiles() {
  let outDir = fileURLToPath(new URL('./dist', import.meta.url))
  return {
    name: 'fabrics-pascal-public',
    configResolved(config: { root: string; build: { outDir: string } }) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: never, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0])
        const dir = path.split('/')[1] ?? ''
        const file = normalize(join(PASCAL_PUBLIC, path))
        if (!PASCAL_PUBLIC_DIRS.includes(dir) || !file.startsWith(PASCAL_PUBLIC) || !existsSync(file) || !statSync(file).isFile()) return next()
        const out = res as unknown as { setHeader: (k: string, v: string) => void }
        out.setHeader('Content-Type', CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream')
        createReadStream(file).pipe(res as never)
      })
    },
    closeBundle() {
      for (const dir of PASCAL_PUBLIC_DIRS) {
        const from = join(PASCAL_PUBLIC, dir)
        if (existsSync(from)) cpSync(from, join(outDir, dir), { recursive: true, force: false })
      }
    },
  }
}

// Paquets de Pascal (workspaces npm, M24 bis U2a) : Vite lit directement leurs sources TypeScript, sans
// `build:pascal` ni pré-regroupement. Chaque entrée `exports` d'un paquet (`./dist/x/index.js`) devient un
// alias vers sa source (`./src/x/index.ts`), sous-chemins compris (`@pascal-app/core/schema`,
// `@pascal-app/viewer/ui`…) : une seule copie de chaque module, en source. Une modification du code de
// Pascal est prise en compte au rechargement de la page, sans `--force`.
const PASCAL_PACKAGES = fileURLToPath(new URL('./packages/pascal/packages/', import.meta.url))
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
        // `@pascal-app/mcp/tools/*` : Vite complète l'extension (.ts).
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

// `@pascal-app/geometry-script/sandbox` : le programme de compilation des scripts de géométrie, regroupé
// en un seul fichier et fourni sous forme de texte (il est lancé dans un cadre isolé). Pascal le
// fabriquait avec Bun à son build (`scripts/build-sandbox.ts`) ; ici Vite le regroupe au premier import.
const GEOMETRY_SANDBOX = '\0fabrics-geometry-sandbox'
function geometrySandbox(): Plugin {
  return {
    name: 'fabrics-geometry-sandbox',
    resolveId(id) {
      return id === '@pascal-app/geometry-script/sandbox' ? GEOMETRY_SANDBOX : null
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
  plugins: [react(), tailwindcss(), pascalPublicFiles(), geometrySandbox()],
  resolve: {
    // Paquets de Pascal : `next/image` → simple <img>, sans serveur Next.js.
    alias: [
      { find: 'next/image', replacement: fileURLToPath(new URL('./src/pascal/NextImageShim.tsx', import.meta.url)) },
      {
        find: /^next\/dist\/shared\/lib\/(image-config|image-config-context\.shared-runtime|match-remote-pattern)$/,
        replacement: fileURLToPath(new URL('./src/pascal/NextInternalsShim.ts', import.meta.url)),
      },
      // Sources des paquets de Pascal (`@pascal-app/core`, `/i18n`, `/schema`, viewer, nodes, editor…).
      ...pascalSourceAliases(),
      // Fichiers WebAssembly de web-ifc (M22, import IFC), dépendance de Pascal.
      {
        find: /^web-ifc\/(web-ifc(?:-mt)?\.wasm)(\?.*)?$/,
        replacement: `${fileURLToPath(new URL('./node_modules/web-ifc/', import.meta.url))}$1$2`,
      },
      // Composants de l'application Pascal repris tels quels (barre de vue, M19 A5) ; leurs imports
      // `@/…` désignent cette application (Fabrics n'utilise pas `@/`).
      {
        find: /^@pascal-app-host\/(.*)$/,
        replacement: `${fileURLToPath(new URL('./packages/pascal/apps/editor/components/', import.meta.url))}$1`,
      },
      {
        find: /^@\/(.*)$/,
        replacement: `${fileURLToPath(new URL('./packages/pascal/apps/editor/', import.meta.url))}$1`,
      },
      // Modules d'extension de Pascal (arbres, environnement, piscine…, M19 A5) : fournis en source.
      {
        find: /^@pascal-app\/plugin-([a-z-]+)$/,
        replacement: `${fileURLToPath(new URL('./node_modules/@pascal-app/', import.meta.url))}plugin-$1/src/index.ts`,
      },
      // Module WebXR (réalité virtuelle, M19 A6) : fourni en source, chargé seulement s'il est installé.
      {
        find: /^@webxr\/plugin$/,
        replacement: fileURLToPath(new URL('./node_modules/@webxr/plugin/src/index.ts', import.meta.url)),
      },
      {
        find: /^@webxr\/plugin\/pascal-editor$/,
        replacement: fileURLToPath(new URL('./node_modules/@webxr/plugin/src/integrations/pascal-editor/index.ts', import.meta.url)),
      },
    ],
    // Une seule copie de React et de three, comme l'impose Pascal (next.config.ts de son application).
    dedupe: ['react', 'react-dom', 'three', '@react-three/fiber'],
  },
  // collab-server/ a ses propres dépendances et ses propres tests (npm test dans ce dossier).
  // packages/pascal/ : tests de Pascal sous bun (npm run test:pascal), jamais sous Vitest (ADR 0002).
  // `tmp/` : brouillons hors de Git (jamais lancés par la CI).
  test: { exclude: [...configDefaults.exclude, 'collab-server/**', 'packages/pascal/**', 'tmp/**'] },
})
