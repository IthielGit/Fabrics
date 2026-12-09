// Gardes statiques de M24 bis « Fabrics unifié » (ADR 0008) : `npm run check:unified`
// (`-- --update` pour réécrire les références après une correction).
//
// Chaque garde compte des écarts (fichier → nombre, ou capacité → problème) et les compare à sa référence
// dans `baseline/unified/` : c'est un cliquet. Un écart nouveau ou en hausse bloque tout de suite ; un
// écart corrigé est signalé et la référence doit être réécrite (commit séparé). Les écarts d'aujourd'hui
// sont donc tolérés le temps de leur lot, mais aucun nouveau ne peut entrer.
//
//   1. unités       : longueur mise en forme à la main (`toFixed(…) + ' m'`, `${x} cm`…) hors de la
//                     fonction unique `packages/core/src/units/format.ts` (bloquante dès U4 : 0 écart) ;
//   3. nommage      : « pascal » dans le code, les noms de fichiers et les textes d'interface ;
//   5. doublons     : jscpd sur `src/` et tous les modules (`fail-on-new-clones`) ;
//   6. capacités    : `docs/capabilities.md`, un seul propriétaire par ligne, sans « à décider », fichiers
//                     cités existants ;
//   7. défauts      : une valeur par défaut (épaisseur de mur, hauteur de niveau…) définie une seule fois,
//                     dans `packages/core/src/defaults.ts` (bloquante dès U5c : 0 écart).
//
// Les gardes 2 (affichage réel, `check:display`), 4 (imports, `src/architecture.test.ts`) et 8 (baseline
// des métrés et du DQE, `src/baseline`) ont leur propre test.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const repo = join(import.meta.dirname, '..')
const UPDATE = process.argv.includes('--update')
const REF_DIR = join(repo, 'baseline/unified')
const PASCAL_PACKAGES = 'packages'
/** Codes de couleur du terminal (caractère d'échappement 27, puis « [ … m »). */
const ANSI_COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

/** Les sources de l'application et de tous les modules (sans tests, jeux d'essai ni fichiers compilés). */
const SOURCE_ROOTS = [
  'src',
  ...readdirSync(join(repo, PASCAL_PACKAGES))
    .map((name) => `${PASCAL_PACKAGES}/${name}/src`)
    .filter((dir) => existsSync(join(repo, dir))),
]
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '__fixtures__', '__tests__', 'test-utils'])
const isTest = (path) => /\.(test|spec|bench)\.[cm]?[jt]sx?$/.test(path)
/** Fichiers compilés (le catalogue `src/locales/fr.ts` est produit par `npm run i18n` depuis `fr.po`). */
const GENERATED = new Set(['src/locales/fr.ts'])

function walk(dir, extensions, out = []) {
  for (const name of readdirSync(join(repo, dir))) {
    const path = `${dir}/${name}`
    if (statSync(join(repo, path)).isDirectory()) {
      if (!SKIPPED_DIRS.has(name)) walk(path, extensions, out)
    } else if (extensions.some((ext) => name.endsWith(ext)) && !isTest(name) && !GENERATED.has(path)) out.push(path)
  }
  return out
}

const read = (path) => readFileSync(join(repo, path), 'utf8')
const CODE_FILES = SOURCE_ROOTS.flatMap((dir) => walk(dir, ['.ts', '.tsx']))

function countMatches(text, patterns) {
  let total = 0
  for (const line of text.split('\n')) {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue // commentaires
    for (const pattern of patterns) total += [...line.matchAll(pattern)].length
  }
  return total
}

// --- Garde 1 : unités ----------------------------------------------------------------------------------

const UNIT_PATTERNS = [
  /toFixed\([^)]*\)[^;\n]{0,12}['`"] ?(m|cm|mm)\b/g, // `x.toFixed(2) + ' m'`, `${x.toFixed(2)} m`
  /\}\s?(m|cm|mm)['`"]/g, // `${x} m`, `${x}cm`, message Lingui `'Longueur : {length} m'`
  /\}\s?(m|mm)\s+[·,;–-]/g, // `'{start} m · {end} m'`
  /['"] (m|cm|mm)['"]/g, // suffixe affiché : `' m'`
  /\+\s*['"](m|cm|mm)['"]/g, // unité collée : `x + 'm'`
  /toFixed\([^)]*\)\}?\s?(m²|m³)/g, // surface ou volume à la main : `${x.toFixed(2)} m²` (point au lieu de virgule)
]
// Une unité de stockage déclarée (`unit: 'm'`, `useLinearDisplay('m', 2)`, `['mm', 'cm', 'm']`) n'est
// pas un affichage : elle n'est plus comptée (M24 bis, U4).

/** Exceptions permanentes, chacune justifiée. */
const UNIT_EXCEPTIONS = new Map([
  ['packages/core/src/units/format.ts', 'la fonction unique de mise en forme et de saisie'],
  ['src/features/export/svg.ts', "taille physique de la page SVG en mm (unité d'impression, pas un affichage)"],
])
/**
 * Textes écrits pour l'IA (outils de l'assistant, serveur MCP) : l'IA lit et écrit la scène en mètres.
 * Exception jusqu'à M25, où l'assistant parlera en cm à l'utilisateur.
 */
const UNIT_EXCEPTION_DIRS = [
  'packages/core/src/agent-tools/',
  'packages/core/src/agent-operations/',
  'packages/nodes/src/agent-tools/',
  'packages/mcp/src/',
  // Lus seulement par ces outils de l'IA (agent-operations, MCP, scripts de géométrie) :
  'packages/core/src/lib/site-placement.ts', // résumé d'implantation sur la parcelle
  'packages/core/src/procedural-items/design.ts', // diagnostics des recettes d'objets
  'packages/core/src/spatial/usage-field/', // constats d'usage (cercle de giration, passages)
  'packages/core/src/building/merge-windows.ts', // refus renvoyés à l'IA
  'packages/core/src/building/wall-openings.ts', // refus renvoyés à l'IA
  'packages/core/src/validation/opening-bounds.ts', // contrôle du JSON de construction de l'IA
]

function unitsGuard() {
  const counts = {}
  for (const file of CODE_FILES) {
    if (UNIT_EXCEPTIONS.has(file) || UNIT_EXCEPTION_DIRS.some((dir) => file.startsWith(dir))) continue
    const n = countMatches(read(file), UNIT_PATTERNS)
    if (n) counts[file] = n
  }
  return counts
}

// --- Garde 3 : nommage ---------------------------------------------------------------------------------

/** Exceptions permanentes : la notice de licence et l'historique ne sont pas parcourus ; le code oui. */
const NAMING_FILES = [
  ...SOURCE_ROOTS.flatMap((dir) => walk(dir, ['.ts', '.tsx', '.css'])),
  'src/locales/fr.po',
].filter((file) => existsSync(join(repo, file)))

function namingGuard() {
  const counts = {}
  for (const file of NAMING_FILES) {
    // Seul le nom du fichier compte ici, pas les dossiers qui le contiennent.
    const name = file.split('/').pop()
    const n = (read(file).match(/pascal/gi)?.length ?? 0) + (/pascal/i.test(name) ? 1 : 0)
    if (n) counts[file] = n
  }
  return counts
}

// --- Garde 5 : doublons --------------------------------------------------------------------------------

function duplicatesGuard() {
  // Chemin relatif : la commande passe par le shell et le dossier du dépôt contient une espace.
  const baseline = 'baseline/unified/jscpd-baseline.json'
  const args = [
    'jscpd',
    ...SOURCE_ROOTS,
    '-f', 'typescript,tsx',
    '-k', '70',
    '-i', '**/*.test.ts,**/*.test.tsx,**/i18n/**,**/__fixtures__/**,**/dist/**',
    '-t', '100',
    '-r', 'console',
    '--silent',
    '--baseline', baseline,
    UPDATE || !existsSync(join(repo, baseline)) ? '--update-baseline' : '--fail-on-new-clones',
  ]
  // Une seule chaîne de commande (les motifs sont entre guillemets) : le shell trouve `npx` sous Windows.
  const command = args.map((arg) => (/[*,]/.test(arg) ? `"${arg}"` : arg)).join(' ')
  const run = spawnSync(`npx ${command}`, { cwd: repo, encoding: 'utf8', shell: true })
  const summary = (run.stdout ?? '').split('\n').find((line) => line.includes('Duplications detection')) ?? ''
  return { ok: run.status === 0, summary: summary.replace(ANSI_COLOR, '').trim(), output: run.stdout + run.stderr }
}

// --- Garde 6 : registre des capacités ------------------------------------------------------------------

/** Où chercher un fichier cité par un chemin court. */
const PATH_BASES = [
  '',
  'src/',
  'src/features/',
  ...readdirSync(join(repo, 'src/features')).map((name) => `src/features/${name}/`),
  'src/components/editor-shell/',
  `${PASCAL_PACKAGES}/`,
  ...SOURCE_ROOTS.filter((dir) => dir !== 'src').flatMap((dir) => [`${dir}/`, `${dir}/lib/`]),
]

function citedFileExists(path) {
  const clean = path.replace(/#.*$/, '').replace(/:\d+(-\d+)?$/, '')
  if (clean.includes('...') || clean.includes('*')) return true // motif, pas un fichier
  return PATH_BASES.some((base) => existsSync(join(repo, base + clean)))
}

function capabilitiesGuard() {
  const problems = {}
  const lines = read('docs/capabilities.md').split('\n')
  for (const line of lines) {
    if (!line.startsWith('|') || /^\|\s*-/.test(line) || line.startsWith('| Capacité')) continue
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    const capability = cells[0]
    const owner = cells.at(-1) ?? ''
    const add = (problem) => {
      problems[`${capability} → ${problem}`] = 1
    }
    if (!owner) add('aucun propriétaire')
    if (/à décider|à trancher/i.test(owner)) add('propriétaire « à décider »')
    if (/\s\/\s|\bou\b/.test(owner)) add('plusieurs propriétaires')
    for (const [, path] of line.matchAll(/`([\w./-]+\.(?:tsx?|mjs|json|sql|css))`/g)) {
      if (path.includes('/') && !citedFileExists(path)) add(`fichier introuvable ${path}`)
    }
  }
  return problems
}

// --- Garde 7 : valeurs par défaut ----------------------------------------------------------------------

/** Concept → noms de constantes qui le définissent (un préfixe d'origine ne change pas le concept). */
const DEFAULT_CONCEPTS = {
  'épaisseur de mur par défaut': /^(DEFAULT|PASCAL|PREFAB|DRAFT)_WALL_THICKNESS$/,
  'hauteur de niveau par défaut': /^(DEFAULT|PASCAL)_LEVEL_HEIGHT$/,
  'hauteur de mur par défaut': /^(DEFAULT|PASCAL)_WALL_HEIGHT$/,
  'épaisseur de dalle par défaut': /^(DEFAULT|PASCAL)_SLAB_THICKNESS$/,
  'épaisseur minimale de mur': /^MIN_WALL_THICKNESS$/,
  'épaisseur visible minimale de mur (plan)': /^FLOORPLAN_MIN_VISIBLE_WALL_THICKNESS$/,
  'épaisseur de mur de gaine d’ascenseur': /^DEFAULT_ELEVATOR_SHAFT_WALL_THICKNESS$/,
}

function defaultsGuard() {
  const definitions = {}
  for (const file of CODE_FILES) {
    if (file.includes('/templates/')) continue // modèles de maisons de l'IA : valeurs d'exemple
    for (const [, name] of read(file).matchAll(/(?:const|let)\s+([A-Z][A-Z0-9_]+)\s*[=:]/g)) {
      for (const [concept, pattern] of Object.entries(DEFAULT_CONCEPTS)) {
        if (pattern.test(name)) definitions[concept] = (definitions[concept] ?? 0) + 1
      }
    }
  }
  // Une seule définition est la cible : seules les définitions en trop sont des écarts.
  return Object.fromEntries(Object.entries(definitions).filter(([, n]) => n > 1).map(([k, n]) => [k, n - 1]))
}

// --- Cliquet commun ------------------------------------------------------------------------------------

function ratchet(name, file, current) {
  const path = join(REF_DIR, file)
  const total = Object.values(current).reduce((a, b) => a + b, 0)
  if (UPDATE || !existsSync(path)) {
    writeFileSync(path, `${JSON.stringify({ total, deviations: current }, null, 2)}\n`)
    console.log(`✓ ${name} : référence écrite (${total} écart(s) connu(s))`)
    return true
  }
  const known = JSON.parse(readFileSync(path, 'utf8')).deviations
  const worse = Object.entries(current).filter(([key, n]) => n > (known[key] ?? 0))
  const better = Object.entries(known).filter(([key, n]) => (current[key] ?? 0) < n)
  if (better.length) {
    console.log(`  ${name} : ${better.length} écart(s) corrigé(s), lancer \`npm run check:unified -- --update\`.`)
  }
  if (worse.length) {
    console.log(`✗ ${name} : ${worse.length} écart(s) nouveau(x) ou en hausse :`)
    for (const [key, n] of worse) console.log(`    - ${key} : ${n} (référence ${known[key] ?? 0})`)
    return false
  }
  console.log(`✓ ${name} : aucun nouvel écart (${total} connu(s), à corriger dans leur lot)`)
  return true
}

/** Garde sans référence : zéro écart exigé, `--update` n'y change rien (garde 1 depuis U4, garde 7 depuis U5c). */
function strict(name, current) {
  const found = Object.entries(current)
  if (!found.length) {
    console.log(`✓ ${name} : aucun écart (bloquante)`)
    return true
  }
  console.log(`✗ ${name} : ${found.length} fichier(s) en écart (passer par la fonction unique ou justifier une exception) :`)
  for (const [key, n] of found) console.log(`    - ${key} : ${n}`)
  return false
}

mkdirSync(REF_DIR, { recursive: true })
const results = [
  strict('Garde 1, unités', unitsGuard()),
  ratchet('Garde 3, nommage', 'naming.json', namingGuard()),
  ratchet('Garde 6, capacités', 'capabilities.json', capabilitiesGuard()),
  strict('Garde 7, valeurs par défaut', defaultsGuard()),
]
const duplicates = duplicatesGuard()
if (duplicates.ok) console.log(`✓ Garde 5, doublons : aucun nouveau doublon (${duplicates.summary})`)
else console.log(`✗ Garde 5, doublons : nouveau(x) doublon(s)\n${duplicates.output}`)
results.push(duplicates.ok)

if (results.includes(false)) process.exit(1)
console.log(relative(repo, REF_DIR) ? `Références : ${relative(repo, REF_DIR)}` : '')
