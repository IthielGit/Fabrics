// Chargeur Node pour les scripts TypeScript lancés à part dans les tests des modules (M24 bis, U3) :
// fait ce que faisait bun quand on lui donnait un fichier `.ts`.
//   - les fichiers `.ts` / `.tsx` sont traduits à la volée par esbuild et exécutés sur place (leurs
//     chemins relatifs à `import.meta.url` restent justes) ;
//   - `@fabrics/*` mène aux sources des modules (table passée par FABRICS_ALIASES) ;
//   - comme bun, un import sans extension trouve `.ts`, `.tsx`, `.js` ou `index.*`, et un paquet qui
//     n'a qu'un champ `module` est pris dans sa version ESM.
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { transformSync } from 'esbuild'

const aliases = JSON.parse(process.env.FABRICS_ALIASES ?? '{}')
const SUFFIXES = ['.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js']

/** Version ESM (`module`) d'un paquet sans `exports`, à partir du fichier CommonJS trouvé par Node. */
function esmEntry(url) {
  if (!url.startsWith('file:') || !url.includes('/node_modules/')) return undefined
  let dir = dirname(fileURLToPath(url))
  while (!existsSync(join(dir, 'package.json'))) {
    const parent = dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  if (pkg.exports || !pkg.module || pkg.type === 'module') return undefined
  const main = join(dir, pkg.main ?? 'index.js')
  if (fileURLToPath(url) !== main && fileURLToPath(url) !== `${main}.js`) return undefined
  return pathToFileURL(join(dir, pkg.module)).href
}

registerHooks({
  resolve(specifier, context, next) {
    if (aliases[specifier]) return { url: pathToFileURL(aliases[specifier]).href, shortCircuit: true }
    try {
      const result = next(specifier, context)
      const esm = !specifier.startsWith('.') && !specifier.startsWith('node:') ? esmEntry(result.url) : undefined
      return esm ? { ...result, url: esm, format: 'module' } : result
    } catch (error) {
      if (error?.code !== 'ERR_MODULE_NOT_FOUND' && error?.code !== 'ERR_UNSUPPORTED_DIR_IMPORT') throw error
      const base = specifier.replace(/\.js$/, '')
      for (const candidate of [...SUFFIXES.map((s) => base + s), ...SUFFIXES.map((s) => specifier + s)]) {
        try {
          return next(candidate, context)
        } catch {}
      }
      throw error
    }
  },
  load(url, context, next) {
    if (!/\.(?:[cm]?ts|tsx|jsx)$/.test(url.split('?')[0]) || !url.startsWith('file:')) return next(url, context)
    const path = fileURLToPath(url)
    const { code } = transformSync(readFileSync(path, 'utf8'), {
      loader: path.endsWith('x') ? 'tsx' : 'ts',
      format: 'esm',
      jsx: 'automatic',
      target: 'node22',
      sourcefile: path,
      define: { 'import.meta.env': 'process.env' },
    })
    return { format: 'module', source: code, shortCircuit: true }
  },
})
