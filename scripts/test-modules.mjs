// Tests des modules (`packages/*`, `apps/editor`, `plugins/*`, `scripts/i18n*`) sous Vitest :
// `npm run test:modules` (M24 bis, U3 : remplace `test:pascal` et `bun test`).
//
// Lance `vitest run --config vitest.modules.config.ts`, puis compare la liste des tests en échec à la
// référence `baseline/module-tests/known-failures.json` (chaque échec connu y est expliqué) :
//   - un nouvel échec → code de sortie 1 ;
//   - un échec connu qui passe désormais → signalé (mettre la référence à jour, commit séparé).
// Options : --update (réécrit la liste, en gardant les explications), --project=<nom> (un seul module).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const REF_FILE = join(ROOT, 'baseline', 'module-tests', 'known-failures.json')
const OUT_DIR = join(ROOT, 'node_modules', '.cache', 'fabrics-tests')
const OUT_FILE = join(OUT_DIR, 'vitest-modules.json')

const args = process.argv.slice(2)
const update = args.includes('--update')
const project = args.find((a) => a.startsWith('--project='))?.slice('--project='.length)

mkdirSync(OUT_DIR, { recursive: true })
rmSync(OUT_FILE, { force: true })
const vitestArgs = ['vitest', 'run', '--config', 'vitest.modules.config.ts', '--reporter=dot', '--reporter=json', `--outputFile.json=${OUT_FILE}`]
if (project) vitestArgs.push('--project', project)
// Une seule chaîne de commande (arguments fixes) : `npx` trouvé par le shell, sans l'avertissement DEP0190.
const run = spawnSync(['npx', ...vitestArgs.map((a) => (a.includes(' ') ? `"${a}"` : a))].join(' '), {
  cwd: ROOT,
  stdio: 'inherit',
  shell: true,
})
if (!existsSync(OUT_FILE)) {
  console.error(`\nVitest n'a rien produit (code ${run.status}).`)
  process.exit(1)
}

const report = JSON.parse(readFileSync(OUT_FILE, 'utf8'))
/** Nom stable d'un test : fichier relatif au dépôt › titres. */
const failures = []
for (const file of report.testResults) {
  const path = relative(ROOT, file.name).replaceAll('\\', '/')
  if (file.status === 'failed' && file.assertionResults.length === 0) failures.push(`${path} › (le fichier ne se charge pas)`)
  for (const test of file.assertionResults) {
    if (test.status === 'failed') failures.push(`${path} › ${[...test.ancestorTitles, test.title].join(' > ')}`)
  }
}
failures.sort()
const total = { pass: report.numPassedTests, fail: report.numFailedTests, skip: report.numPendingTests + report.numTodoTests }
console.log(`\nTotal : ${total.pass} réussis, ${total.fail} en échec, ${total.skip} ignorés`)

const reference = existsSync(REF_FILE) ? JSON.parse(readFileSync(REF_FILE, 'utf8')) : { reasons: {}, failures: [] }
if (update) {
  mkdirSync(join(ROOT, 'baseline', 'module-tests'), { recursive: true })
  const next = { ...reference, total, failures }
  writeFileSync(REF_FILE, `${JSON.stringify(next, null, 2)}\n`)
  console.log(`Référence écrite : ${relative(ROOT, REF_FILE)}`)
  process.exit(0)
}

const known = new Set(reference.failures)
// Fichiers instables (voir `reasons.instables`) : leurs résultats varient d'un passage à l'autre (charge
// de la machine, verrous de Windows) ; ils ne comptent ni comme nouvel échec ni comme échec corrigé.
const unstable = (name) => (reference.unstable ?? []).some((file) => name.startsWith(`${file} › `))
const inScope = (name) => !project || report.testResults.some((f) => name.startsWith(relative(ROOT, f.name).replaceAll('\\', '/')))
const unexpected = failures.filter((f) => !known.has(f) && !unstable(f))
const fixed = [...known].filter((f) => inScope(f) && !unstable(f) && !failures.includes(f))
if (fixed.length) {
  console.log(`\n${fixed.length} échec(s) connu(s) qui passent désormais (référence à mettre à jour : --update) :`)
  for (const f of fixed) console.log(`  + ${f}`)
}
if (unexpected.length) {
  console.log(`\n${unexpected.length} NOUVEL(S) ÉCHEC(S) par rapport à la référence :`)
  for (const f of unexpected) console.log(`  - ${f}`)
  process.exit(1)
}
console.log('\nRésultats identiques à la référence.')
