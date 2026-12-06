// Construit `@fabrics/geometry-script/sandbox` (dist/sandbox.js et .d.ts) : le worker de compilation des
// scripts de géométrie, regroupé en un seul fichier et publié comme une chaîne. Remplace l'étape Bun
// `scripts/build-sandbox.ts` du module (M24 bis, U2a, ADR 0008), avec esbuild (déjà installé par Vite).
// Lancé après `npm install` et avant `npm run build`. Le bac à sable disparaît au lot U9 (C12).
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const packages = join(import.meta.dirname, '..', 'packages')
const root = join(packages, 'geometry-script')

// Les `exports` des paquets visent `dist/`, absent d'un clone neuf (Cloudflare) : on lit les sources, comme Vite.
const fabricsSources = {
  name: 'fabrics-sources',
  setup(b) {
    b.onResolve({ filter: /^@fabrics\/[^/]+/ }, ({ path }) => {
      const [, name, sub] = path.match(/^@fabrics\/([^/]+)(\/.*)?$/)
      const pkgFile = join(packages, name, 'package.json')
      if (!existsSync(pkgFile)) return null
      const target = JSON.parse(readFileSync(pkgFile, 'utf8')).exports?.[`.${sub ?? ''}`]
      const file = typeof target === 'string' ? target : (target?.import ?? target?.default)
      if (!file) return null
      const source = join(packages, name, file.replace(/^\.\/dist\//, './src/'))
      const found = [source, ...['.ts', '.tsx'].map((ext) => source.replace(/\.js$/, ext))].find(
        (candidate) => candidate.includes(`${join(name, 'src')}`) && existsSync(candidate),
      )
      return found ? { path: found } : null
    })
  },
}

const result = await build({
  plugins: [fabricsSources],
  entryPoints: [join(root, 'src', 'sandbox-worker.ts')],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  minify: true,
  logLevel: 'error',
  // Un script classique n'a pas d'import.meta ; le paquet ne lit que import.meta.env.DEV.
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta': '{}' },
})
const [bundle] = result.outputFiles
if (!bundle || result.outputFiles.length !== 1) throw new Error('Un seul fichier attendu pour le bac à sable')
const header = '/** The geometry-script compile worker, bundled: start it from a blob in a sandbox. */\n'
mkdirSync(join(root, 'dist'), { recursive: true })
writeFileSync(join(root, 'dist', 'sandbox.js'), `${header}export const sandboxWorkerSource = ${JSON.stringify(bundle.text)}\n`)
writeFileSync(join(root, 'dist', 'sandbox.d.ts'), `${header}export declare const sandboxWorkerSource: string\n`)
console.log(`bac à sable des scripts de géométrie : ${(bundle.text.length / 1024).toFixed(0)} Ko`)
