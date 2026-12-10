// Tests des modules (`packages/*`, `plugins/*`) sous Vitest :
// `npm run test:modules` (M24 bis, U3 : remplace `test:fabrics` et `bun test`).
//
// Lance `vitest run --config vitest.modules.config.ts`, puis compare la liste des tests en échec à la
// référence `baseline/module-tests/known-failures.json` (chaque échec connu y est expliqué) :
//   - un nouvel échec → code de sortie 1 (après un second essai, seul, du fichier concerné) ;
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

/** Lance Vitest (tous les tests, ou seulement `files`) et renvoie son rapport JSON. */
function runVitest(outFile, files = []) {
  rmSync(outFile, { force: true })
  const vitestArgs = ['vitest', 'run', '--config', 'vitest.modules.config.ts', '--reporter=dot', '--reporter=json', `--outputFile.json=${outFile}`]
  if (project) vitestArgs.push('--project', project)
  vitestArgs.push(...files)
  // Une seule chaîne de commande (arguments fixes) : `npx` trouvé par le shell, sans l'avertissement DEP0190.
  const run = spawnSync(['npx', ...vitestArgs.map((a) => (a.includes(' ') ? `"${a}"` : a))].join(' '), {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
  })
  if (!existsSync(outFile)) {
    console.error(`\nVitest n'a rien produit (code ${run.status}).`)
    process.exit(1)
  }
  return JSON.parse(readFileSync(outFile, 'utf8'))
}

/** Noms stables des tests en échec : fichier relatif au dépôt › titres. */
function failuresOf(report) {
  const list = []
  for (const file of report.testResults) {
    const path = relative(ROOT, file.name).replaceAll('\\', '/')
    if (file.status === 'failed' && file.assertionResults.length === 0) list.push(`${path} › (le fichier ne se charge pas)`)
    for (const test of file.assertionResults) {
      if (test.status === 'failed') list.push(`${path} › ${[...test.ancestorTitles, test.title].join(' > ')}`)
    }
  }
  return list.sort()
}

const report = runVitest(OUT_FILE)
const failures = failuresOf(report)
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
let unexpected = failures.filter((f) => !known.has(f) && !unstable(f))
// Seconde chance : sous la charge d'une suite complète (environ 1 900 fichiers en parallèle), des tests
// lourds dépassent leur délai alors qu'ils passent seuls. Leurs fichiers sont relancés une fois, à part ;
// seul un échec qui se reproduit compte comme nouvel échec.
if (unexpected.length) {
  const files = [...new Set(unexpected.map((f) => f.split(' › ')[0]))]
  console.log(`\n${unexpected.length} échec(s) hors référence : nouvel essai de ${files.length} fichier(s), seuls…`)
  const again = failuresOf(runVitest(join(OUT_DIR, 'vitest-modules-retry.json'), files))
  const passedAlone = unexpected.filter((f) => !again.includes(f))
  if (passedAlone.length) {
    console.log(`\n${passedAlone.length} test(s) réussi(s) au second essai (délai dépassé sous la charge) :`)
    for (const f of passedAlone) console.log(`  ~ ${f}`)
  }
  unexpected = unexpected.filter((f) => again.includes(f))
}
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
