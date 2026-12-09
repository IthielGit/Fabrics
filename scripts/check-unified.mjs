// Gardes statiques de M24 bis « Fabrics unifié » (ADR 0008) : `npm run check:unified`.
//
// Toutes bloquantes depuis U10 : zéro écart exigé. Seule la garde des doublons garde une référence
// (`baseline/unified/jscpd-baseline.json`, réécrite par `-- --update`) : les répétitions d'aujourd'hui y
// sont listées, aucune nouvelle ne peut entrer.
//
//   1. unités       : longueur mise en forme à la main (`toFixed(…) + ' m'`, `${x} cm`…) hors de la
//                     fonction unique `packages/core/src/units/format.ts` ;
//   3. nommage      : « pascal » dans le code, les tests, les extensions, les scripts, les noms de fichiers
//                     et les textes d'interface, hors valeurs figées justifiées ;
//   5. doublons     : jscpd sur `src/` et tous les modules (`fail-on-new-clones`) ;
//   6. capacités    : `docs/capabilities.md`, un seul propriétaire par ligne, sans « à décider », fichiers
//                     cités existants ;
//   7. défauts      : une valeur par défaut (épaisseur de mur, hauteur de niveau…) définie une seule fois,
//                     dans `packages/core/src/defaults.ts`.
//
// Les gardes 2 (affichage réel, `check:display`), 4 (imports, `src/architecture.test.ts`) et 8 (baseline
// des métrés et du DQE, `src/baseline`) ont leur propre test.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const repo = join(import.meta.dirname, '..')
const UPDATE = process.argv.includes('--update')
const REF_DIR = join(repo, 'baseline/unified')
const MODULE_DIR = 'packages'
/** Codes de couleur du terminal (caractère d'échappement 27, puis « [ … m »). */
const ANSI_COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

/** Les sources de l'application et de tous les modules (sans tests, jeux d'essai ni fichiers compilés). */
const SOURCE_ROOTS = [
  'src',
  ...readdirSync(join(repo, MODULE_DIR))
    .map((name) => `${MODULE_DIR}/${name}/src`)
    .filter((dir) => existsSync(join(repo, dir))),
]
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '__fixtures__', '__tests__', 'test-utils'])
const isTest = (path) => /\.(test|spec|bench)\.[cm]?[jt]sx?$/.test(path)
/** Fichiers compilés (catalogue `src/locales/fr.ts` et `fr-editor.ts`, produits par `npm run i18n` depuis `fr.po`). */
const GENERATED = new Set(['src/locales/fr.ts', 'src/locales/fr-editor.ts'])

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

/**
 * Bloquante depuis U10 (M24 bis) : aucun « pascal » dans le code, les tests, les noms de fichiers ni les
 * textes d'interface. La notice de licence (`THIRD_PARTY_NOTICES.md`) et l'historique (`docs/`) ne sont
 * pas parcourus. Seules restent les valeurs figées ci-dessous, chacune justifiée : les changer casserait
 * des projets, des fichiers ou des liens déjà existants.
 */
const NAMING_FROZEN = [
  // Notices de droit d'auteur des fichiers repris (licence MIT) : jamais modifiées.
  /Copyright \(c\) \d{4} Pascal[\w .]*/g,
  // Format des projets Plan enregistrés dans Supabase (lu et écrit tel quel).
  /'pascal-scene'/g,
  // Ancienne adresse de l'éditeur d'un projet, redirigée vers la nouvelle.
  /\/p\/:projectId\/pascal\b/g,
  // Bibliothèque externe de lecture des quantités tapées (nom du paquet npm).
  /@pascal-app\/lingo/g,
  // Liens de crédit vers les dépôts et la documentation des auteurs d'origine (licence MIT).
  /[\w.:/-]*(?:pascal\.app|pascalorg|pascal-plugin|pascal-viewer\.app)[\w./#-]*/g,
  // Service de cartes externe « Pascal Map » (fournisseur enregistré dans le terrain : `geocodedBy`).
  /'pascal-map'|Pascal Map/g,
  // Graines aléatoires de l'environnement : les changer redessinerait le quartier des projets existants.
  /'pascal-(?:suburbs|neighborhood-v1|outer-neighborhood-v1|shrub|parked-car)'/g,
  // Format d'échange des réseaux de routes exportés par les utilisateurs.
  /'pascal-road-network'/g,
  // Préfixe des identifiants IFC (GlobalId) : le changer renumérote tous les objets des fichiers réexportés.
  /`pascal:\$\{seed\}`/g,
  // Métadonnée enregistrée sur les objets importés d'un IFC.
  /pascalNodeId/g,
]
/** Fichier des noms IFC hérités (lus à l'import des fichiers exportés avant U10). */
const NAMING_FROZEN_FILES = new Set(['packages/ifc-converter/src/legacy-names.ts'])

function walkWithTests(dir, extensions, out = []) {
  for (const name of readdirSync(join(repo, dir))) {
    const path = `${dir}/${name}`
    if (statSync(join(repo, path)).isDirectory()) {
      if (name !== 'node_modules' && name !== 'dist') walkWithTests(path, extensions, out)
    } else if (extensions.some((ext) => name.endsWith(ext)) && !GENERATED.has(path)) out.push(path)
  }
  return out
}

/** Le code, plus les extensions (`plugins/*`) et les scripts du dépôt. */
const NAMING_ROOTS = [
  ...SOURCE_ROOTS,
  ...readdirSync(join(repo, 'plugins')).map((name) => `plugins/${name}`),
  'scripts',
]
const NAMING_SELF = 'scripts/check-unified.mjs' // cette garde cite les anciens noms qu'elle interdit

const NAMING_FILES = [
  ...NAMING_ROOTS.flatMap((dir) => walkWithTests(dir, ['.ts', '.tsx', '.mts', '.mjs', '.css', '.json', '.svg'])),
  'src/locales/fr.po',
].filter((file) => existsSync(join(repo, file)) && !NAMING_FROZEN_FILES.has(file) && file !== NAMING_SELF)

function namingGuard() {
  const counts = {}
  for (const file of NAMING_FILES) {
    // Seul le nom du fichier compte ici, pas les dossiers qui le contiennent.
    const name = file.split('/').pop()
    const text = NAMING_FROZEN.reduce((t, pattern) => t.replace(pattern, ''), read(file))
    const n = (text.match(/pascal/gi)?.length ?? 0) + (/pascal/i.test(name) ? 1 : 0)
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
  `${MODULE_DIR}/`,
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

/** Zéro écart exigé, `--update` n'y change rien (garde 1 depuis U4, 7 depuis U5c, 3 et 6 depuis U10). */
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
  strict('Garde 3, nommage', namingGuard()),
  strict('Garde 6, capacités', capabilitiesGuard()),
  strict('Garde 7, valeurs par défaut', defaultsGuard()),
]
const duplicates = duplicatesGuard()
if (duplicates.ok) console.log(`✓ Garde 5, doublons : aucun nouveau doublon (${duplicates.summary})`)
else console.log(`✗ Garde 5, doublons : nouveau(x) doublon(s)\n${duplicates.output}`)
results.push(duplicates.ok)

if (results.includes(false)) process.exit(1)
console.log(relative(repo, REF_DIR) ? `Références : ${relative(repo, REF_DIR)}` : '')
