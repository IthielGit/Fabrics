// Vérification complète (M17, mécanisme anti-régression du roadmap) : `npm run check:all`.
//
// Enchaîne : build, poids de l'accueil, lint (oxlint), tests Vitest (dont la baseline `src/baseline` et le test
// d'architecture `src/architecture.test.ts`), tests des modules (Vitest, comparés à leur référence),
// contrôle des scripts SQL (PGlite, M23), puis détection de copier-coller dans `src/` (jscpd, accord de
// l'utilisateur le 2026-11-18), croissance du temps de calcul (M24), gardes « Fabrics unifié » et affichage réel en cm (M24 bis). Toutes les étapes tournent, puis la liste des échecs est donnée ; `--sans-modules` saute l'étape longue.
//
// `--reprise` (demande de l'utilisateur du 2026-12-13) : ce qui a déjà réussi n'est pas refait. Chaque étape
// réussie est notée avec l'état exact des fichiers (arbre git du dossier de travail, fichiers non commités
// compris). En reprise, une étape notée n'est relancée que si un fichier qu'elle vérifie a changé depuis ;
// une étape en échec ou jamais passée est toujours relancée. Les tests des modules ne relancent que les
// modules touchés et ceux qui les importent.
import { spawnSync, execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const CACHE_DIR = join(ROOT, 'node_modules', '.cache', 'fabrics-check')
const STATE_FILE = join(CACHE_DIR, 'check-all.json')

// --- Ce que vérifie chaque étape -------------------------------------------------------------------------
// `only` : seuls ces chemins comptent ; `ignore` : ces chemins ne comptent pas (tout le reste compte).
// En cas de doute, un chemin compte : mieux vaut relancer une étape pour rien que de laisser passer un recul.
const PACKAGE_FILES = ['package.json', 'package-lock.json']
/** Textes sans effet sur le code (le registre des capacités, lu par la garde 6, n'en fait pas partie). */
const isDoc = (file) =>
  (file.startsWith('docs/') && file !== 'docs/capabilities.md') || (!file.includes('/') && file.endsWith('.md')) ||
  file.startsWith('.claude/') || file.startsWith('.impeccable/') || file.startsWith('.github/')
const OWN_SCRIPTS = ['scripts/check-all.mjs', 'scripts/test-modules.mjs', 'scripts/check-unified.mjs', 'scripts/check-sql.mjs']
const startsWithAny = (file, prefixes) => prefixes.some((p) => file === p || file.startsWith(p))
const scope = ({ only, ignore = [] }) => (file) =>
  !isDoc(file) && (only ? startsWithAny(file, only) : !startsWithAny(file, ignore))

const STEPS = [
  // `npm run build` (`tsc -b`) vérifie aussi les types des modules (projets référencés).
  { label: 'Build', args: ['run', 'build'], affects: scope({ ignore: ['baseline/', 'supabase/', ...OWN_SCRIPTS] }) },
  // Lot Performance 2 : l'accueil reste léger (budget de poids, sans moteur 3D), d'après le build.
  { label: 'Poids de l’accueil (build)', args: ['run', 'check:weight'], affects: scope({ ignore: ['baseline/', 'supabase/', ...OWN_SCRIPTS] }) },
  { label: 'Lint (oxlint, application et modules)', args: ['run', 'lint'], affects: scope({ ignore: ['baseline/', 'supabase/'] }) },
  {
    label: 'Tests Fabrics (Vitest, baseline, architecture)',
    args: ['test'],
    affects: scope({ ignore: ['baseline/unified/', 'baseline/module-tests/', 'baseline/visual/', ...OWN_SCRIPTS] }),
  },
  // M23 : scripts SQL de Supabase exécutés dans PGlite, règles d'accès vérifiées.
  { label: 'Scripts SQL et règles d’accès (PGlite)', args: ['run', 'check:sql'], affects: scope({ only: ['supabase/', 'scripts/check-sql.mjs', ...PACKAGE_FILES] }) },
  { label: 'Doublons de code (jscpd)', args: ['run', 'check:duplicates'], affects: scope({ only: ['src/', '.jscpd.json', ...PACKAGE_FILES] }) },
  // M24 bis (ADR 0008) : gardes « Fabrics unifié » (unités, nommage, doublons de tout le code, capacités,
  // valeurs par défaut), toutes bloquantes depuis U10 ; seuls les doublons gardent une référence.
  {
    label: 'Gardes Fabrics unifié',
    args: ['run', 'check:unified'],
    affects: (file) => scope({ ignore: ['baseline/', 'supabase/'] })(file) || file.startsWith('baseline/unified/'),
  },
  // M24 (24.5) : croissance du temps de calcul entre des plans de 500 et 1 000 éléments (pas de seuil
  // en millisecondes, qui dépend de la machine ; les seuils D24-1 : `npm run check:perf`).
  {
    label: 'Croissance du temps de calcul (plans générés)',
    args: ['run', 'check:perf'],
    env: { PERF_QUICK: '1' },
    affects: scope({ ignore: ['baseline/', 'supabase/', ...OWN_SCRIPTS] }),
  },
  // M24 bis, garde 2 : la maison d'exemple ouverte dans Chromium, aucune longueur en m ou en mm à l'écran.
  {
    label: 'Affichage réel en cm (Chromium)',
    args: ['run', 'check:display'],
    affects: (file) =>
      scope({ ignore: ['baseline/', 'supabase/', ...OWN_SCRIPTS] })(file) || file === 'baseline/unified/display-units.json',
  },
  // M24 bis, U3 : tests des modules sous Vitest, comparés à baseline/module-tests/known-failures.json.
  // En dernier : c'est l'étape longue (environ une heure) ; les contrôles rapides donnent leur verdict avant.
  {
    label: 'Tests des modules (Vitest)',
    args: ['run', 'test:modules'],
    modules: true,
    affects: scope({
      only: ['packages/', 'plugins/', 'tooling/', 'fixtures/', 'patches/', 'baseline/module-tests/', 'scripts/test-modules.mjs',
        'vitest.modules.config.ts', 'vite.config.ts', 'tsconfig', ...PACKAGE_FILES],
    }),
  },
]

// --- État des fichiers et étapes déjà réussies ------------------------------------------------------------

const git = (args, env) => execFileSync('git', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8' }).trim()

/** Arbre git du dossier de travail tel qu'il est (fichiers modifiés et nouveaux compris), sans toucher à l'index. */
function workingTree() {
  mkdirSync(CACHE_DIR, { recursive: true })
  const index = join(CACHE_DIR, 'index')
  copyFileSync(join(ROOT, git(['rev-parse', '--git-path', 'index'])), index)
  git(['add', '-A'], { GIT_INDEX_FILE: index })
  return git(['write-tree'], { GIT_INDEX_FILE: index })
}

/** Fichiers changés entre deux arbres, ou `null` si l'ancien n'existe plus (tout est alors à refaire). */
function changedFiles(from, to) {
  try {
    return git(['diff', '--name-only', '--no-renames', from, to]).split('\n').filter(Boolean)
  } catch {
    return null
  }
}

const readState = () => (existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : { steps: {} })
const writeState = (state) => writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`)

// --- Tests des modules : seulement les modules touchés et ceux qui les importent ---------------------------

const PACKAGES = readdirSync(join(ROOT, 'packages')).filter((name) => existsSync(join(ROOT, 'packages', name, 'package.json')))
/** Projets de `vitest.modules.config.ts` : un par paquet, plus `plugins` et `tooling`. */
const PROJECTS = [...PACKAGES.map((name) => ({ name: `@fabrics/${name}`, dir: `packages/${name}`, pkg: name })),
  { name: 'plugins', dir: 'plugins' }, { name: 'tooling', dir: 'tooling' }]

/** Paquets `@fabrics/*` importés par les fichiers d'un dossier. */
function importsOf(dir, found = new Set()) {
  for (const name of readdirSync(join(ROOT, dir))) {
    if (name === 'node_modules' || name === 'dist') continue
    const path = `${dir}/${name}`
    if (statSync(join(ROOT, path)).isDirectory()) importsOf(path, found)
    else if (/\.(ts|tsx|mts)$/.test(name)) {
      for (const m of readFileSync(join(ROOT, path), 'utf8').matchAll(/['"]@fabrics\/([a-z-]+)/g)) {
        if (PACKAGES.includes(m[1])) found.add(m[1])
      }
    }
  }
  return found
}

/** Projets à relancer, ou `null` pour tous (un fichier commun à tous les modules a changé). */
function moduleProjects(files) {
  const touched = new Set()
  for (const file of files) {
    const project = PROJECTS.find((p) => file.startsWith(`${p.dir}/`))
    if (!project) return null
    touched.add(project.name)
  }
  // Un paquet touché : tous ceux qui l'importent, de proche en proche, sont relancés aussi.
  const imports = new Map(PROJECTS.map((p) => [p.name, importsOf(p.dir)]))
  let grew = true
  while (grew) {
    grew = false
    for (const p of PROJECTS) {
      if (touched.has(p.name)) continue
      if ([...imports.get(p.name)].some((pkg) => touched.has(`@fabrics/${pkg}`))) {
        touched.add(p.name)
        grew = true
      }
    }
  }
  return touched.size === PROJECTS.length ? null : PROJECTS.filter((p) => touched.has(p.name)).map((p) => p.name)
}

// --- Passage ------------------------------------------------------------------------------------------------

// `--sans-modules` : tout sauf les tests des modules (quelques minutes), pour le travail courant.
const skipModules = process.argv.includes('--sans-modules')
const resume = process.argv.includes('--reprise')
const run = (args, env) => spawnSync(['npm', ...args].join(' '), { cwd: ROOT, stdio: 'inherit', shell: true, env: { ...process.env, ...env } }).status === 0

const started = Date.now()
const tree = workingTree()
const state = readState()
const failed = []
const alreadyDone = []
// Toutes les étapes tournent, même après un échec : un seul passage donne la liste complète à corriger.
for (const step of STEPS) {
  const { label, args, env } = step
  if (skipModules && step.modules) {
    console.log(`\n— ${label} : non lancés (--sans-modules)`)
    continue
  }
  let projects = null
  const done = state.steps[label]
  if (resume && done) {
    const changed = changedFiles(done.tree, tree)
    const relevant = changed?.filter(step.affects)
    if (relevant && relevant.length === 0) {
      console.log(`\n✓ ${label} : déjà réussi le ${done.at}, aucun fichier vérifié n'a changé depuis`)
      alreadyDone.push(label)
      continue
    }
    if (relevant && step.modules) projects = moduleProjects(relevant)
    if (relevant) console.log(`\n${label} : ${relevant.length} fichier(s) vérifié(s) changé(s) depuis le passage réussi du ${done.at}`)
  }
  console.log(`\n=== ${label}${projects ? ` : ${projects.join(', ')}` : ''} ===`)
  const t0 = Date.now()
  // Une seule chaîne de commande (arguments fixes) : `npm` trouvé par le shell, sans l'avertissement DEP0190.
  const ok = projects ? projects.every((p) => run([...args, '--', `--project=${p}`], env)) : run(args, env)
  const seconds = Math.round((Date.now() - t0) / 1000)
  if (!ok) {
    console.error(`\n✗ ${label} : échec (${seconds} s).`)
    failed.push(label)
    delete state.steps[label]
    writeState(state)
    // Sans build, les étapes suivantes n'ont pas de sens.
    if (label === 'Build') break
    continue
  }
  console.log(`✓ ${label} (${seconds} s)`)
  // Noté aussitôt : un passage interrompu garde les étapes déjà réussies.
  state.steps[label] = { tree, at: new Date().toLocaleString('fr-BE') }
  writeState(state)
}
const total = Math.round((Date.now() - started) / 1000)
if (failed.length) {
  console.error(`\n✗ check:all en échec (${total} s) : ${failed.join(', ')}`)
  process.exit(1)
}
const notes = [skipModules && 'sans les tests des modules', alreadyDone.length && `${alreadyDone.length} étape(s) déjà réussie(s) non refaite(s)`].filter(Boolean)
console.log(`\n✓ check:all réussi en ${total} s${notes.length ? ` (${notes.join(' ; ')})` : ''}`)
