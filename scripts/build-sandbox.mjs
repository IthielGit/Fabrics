// Construit `@pascal-app/geometry-script/sandbox` (dist/sandbox.js et .d.ts) : le worker de compilation des
// scripts de géométrie, regroupé en un seul fichier et publié comme une chaîne. Remplace l'étape Bun
// `scripts/build-sandbox.ts` du module (M24 bis, U2a, ADR 0008), avec esbuild (déjà installé par Vite).
// Lancé après `npm install` et avant `npm run build`. Le bac à sable disparaît au lot U9 (C12).
import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'packages', 'pascal', 'packages', 'geometry-script')
const result = await build({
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
