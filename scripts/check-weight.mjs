// Budget de poids de l'accueil (lot Performance 2) : `npm run check:weight`, après `npm run build`
// (étape de `check:all`). Contrôle fondé sur les fichiers du build, pas sur des durées : il ne dépend pas
// de la vitesse de la machine.
//
// L'accueil charge d'office le script d'entrée de `dist/index.html`, ses fichiers préchargés et tout ce
// qu'ils importent sans `import()`. Ce total doit rester sous le budget et ne contenir ni three.js ni le
// moteur de Fabrics (ceux-ci viennent avec l'éditeur, à la demande).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = join(import.meta.dirname, '..', process.argv[2] ?? 'dist')
/** JavaScript de l'accueil, non compressé (1,0 Mo mesuré le 2026-12-04, contre 10,4 Mo avant le lot 2). */
const HOME_BUDGET_BYTES = 1_500_000
/** Signes du moteur : nom des fichiers de three.js, message d'erreur du registre de Fabrics. */
const ENGINE_NAME = /^three\.(module|core|webgpu)-/
const ENGINE_TEXT = ['[registry] plugin "', 'THREE.WebGLRenderer']
const STATIC_IMPORT = /(?:import|from)\s*["']\.\/([^"']+\.js)["']/g

if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`Pas de build dans ${DIST} : lancer d'abord npm run build.`)
  process.exit(1)
}
const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const queue = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((match) => match[1])
const seen = new Set()
let total = 0
const problems = []
while (queue.length > 0) {
  const name = queue.shift()
  if (seen.has(name)) continue
  seen.add(name)
  const text = readFileSync(join(DIST, 'assets', name), 'utf8')
  total += Buffer.byteLength(text)
  if (ENGINE_NAME.test(name) || ENGINE_TEXT.some((marker) => text.includes(marker))) problems.push(`moteur 3D dans l'accueil : ${name}`)
  for (const match of text.matchAll(STATIC_IMPORT)) queue.push(match[1])
}
const mb = (bytes) => `${(bytes / 1e6).toFixed(2).replace(".", ",")} Mo`
if (total > HOME_BUDGET_BYTES) problems.push(`JavaScript de l'accueil : ${mb(total)} pour un budget de ${mb(HOME_BUDGET_BYTES)}`)
if (seen.size === 0) problems.push('aucun script trouvé dans index.html')

if (problems.length > 0) {
  for (const problem of problems) console.error(`✗ ${problem}`)
  process.exit(1)
}
console.log(`✓ Accueil : ${seen.size} fichiers, ${mb(total)} de JavaScript (budget ${mb(HOME_BUDGET_BYTES)}), sans moteur 3D`)
