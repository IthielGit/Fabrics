// Versions de `packages/pascal/bun.lock` reportées dans les `overrides` npm de la racine (M24 bis, U2a).
//
// Pourquoi : depuis U2a, une seule commande `npm install` installe Fabrics et les paquets de Pascal
// (workspaces npm). npm ne lit pas `bun.lock` ; sans ce report, il choisit d'autres versions (163 écarts
// mesurés en M17, ADR 0002) et des tests de géométrie de Pascal échouent. Ce script relit `bun.lock`, suit
// le graphe des dépendances à partir des workspaces déclarés dans `package.json` (et des dépendances de la
// racine), et écrit dans `package.json` → `overrides` :
//   - la version exacte de bun pour chaque paquet atteint (`"nom": "1.2.3"`) ;
//   - les copies imbriquées de bun (`a/node_modules/b` dans une autre version) en override imbriqué
//     (`"a": { ".": "…", "b": "…" }`) ;
//   - pour une dépendance directe de la racine déjà à la version de bun, `"nom": "$nom"` (npm refuse
//     qu'un override contredise une dépendance directe) : une seule copie partout, comme les `overrides`
//     de Pascal (`three`, `react`…). Une dépendance directe à une autre version est signalée, jamais forcée.
//
// Conflits de « peer dependencies » : les greffons tiers (`plugin-bones`, `@mint/pascal-plugin`,
// `plugin-bath-space`) demandent `@pascal-app/core` < 1 ou `zod` < 4.6. npm n'applique pas les overrides
// aux peer dependencies (essayé le 2026-12-05) : `.npmrc` active `legacy-peer-deps`, et les peer
// dependencies que bun installait sont déclarées à la racine. `--report` vérifie qu'aucune ne manque.
//
// Usage :
//   node scripts/lock-versions-from-bun.mjs           écrit les overrides
//   node scripts/lock-versions-from-bun.mjs --check   n'écrit rien ; code 1 si les overrides sont périmés
//   node scripts/lock-versions-from-bun.mjs --report  compare l'installation (package-lock.json) à bun.lock
// À relancer après toute modification de `bun.lock`, des workspaces ou des dépendances de la racine.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = join(import.meta.dirname, '..')
const BUN_LOCK = join(repo, 'packages/pascal/bun.lock')
const PKG = join(repo, 'package.json')
const NPM_LOCK = join(repo, 'package-lock.json')

const readJsonc = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/,(\s*[}\]])/g, '$1'))

/** `@a/b/c/@d/e` → ['@a/b', 'c', '@d/e'] */
function segments(key) {
  const parts = key.split('/')
  const out = []
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith('@')) out.push(`${parts[i]}/${parts[++i]}`)
    else out.push(parts[i])
  }
  return out
}

/** Paquets de bun.lock atteints depuis les workspaces déclarés et les dépendances de la racine. */
function reachedPackages(lock, pkg) {
  const prefix = 'packages/pascal/'
  const wsPaths = (pkg.workspaces ?? []).filter((w) => w.startsWith(prefix)).map((w) => w.slice(prefix.length))
  const wsByName = new Map()
  for (const [path, ws] of Object.entries(lock.workspaces)) {
    if (path !== '' && wsPaths.includes(path)) wsByName.set(ws.name, ws)
  }
  const missing = wsPaths.filter((p) => !lock.workspaces[p])
  if (missing.length) console.warn(`! workspaces absents de bun.lock : ${missing.join(', ')}`)

  /** Entrée de `packages` : [ident, registry, info, sha] (registre) ou [ident, info] (git, workspace). */
  const entry = (key) => {
    const e = lock.packages[key]
    if (!e) return null
    const ident = e[0]
    const at = ident.lastIndexOf('@')
    const version = ident.slice(at + 1)
    const info = (typeof e[1] === 'object' ? e[1] : e[2]) ?? {}
    const registry = typeof e[1] === 'string' && !version.includes(':')
    return { key, name: ident.slice(0, at), version, info, registry }
  }
  /** Résolution façon bun : `a/b/c` cherché de la copie la plus imbriquée vers la racine. */
  const resolve = (parentKey, dep) => {
    const segs = parentKey ? segments(parentKey) : []
    for (let n = segs.length; n >= 0; n--) {
      const key = [...segs.slice(0, n), dep].join('/')
      if (lock.packages[key]) return key
    }
    return null
  }
  const reached = new Set()
  const visit = (parentKey, deps) => {
    for (const dep of Object.keys(deps ?? {})) {
      const key = resolve(parentKey, dep)
      if (!key || reached.has(key)) continue
      reached.add(key)
      const e = entry(key)
      if (e) visit(key, { ...e.info.dependencies, ...e.info.optionalDependencies, ...e.info.peerDependencies })
    }
  }
  for (const [name, ws] of wsByName) {
    visit(name, { ...ws.dependencies, ...ws.devDependencies, ...ws.optionalDependencies, ...ws.peerDependencies })
  }
  visit('', { ...pkg.dependencies, ...pkg.devDependencies })
  const keys = [...reached].sort((a, b) => segments(a).length - segments(b).length || a.localeCompare(b))
  return { keys, entry, wsByName }
}

function buildOverrides(lock, pkg) {
  const { keys, entry, wsByName } = reachedPackages(lock, pkg)
  const rootDeps = { ...pkg.dependencies, ...pkg.devDependencies }
  const overrides = {}
  const conflicts = []
  const setNested = (path, version) => {
    let node = overrides
    for (let i = 0; i < path.length - 1; i++) {
      const cur = node[path[i]]
      if (typeof cur === 'string') node[path[i]] = { '.': cur }
      else if (!cur) node[path[i]] = {}
      node = node[path[i]]
    }
    const last = path[path.length - 1]
    if (typeof node[last] === 'object') node[last]['.'] = version
    else node[last] = version
  }
  for (const key of keys) {
    const e = entry(key)
    if (!e || !e.registry) continue
    const segs = segments(key)
    // Copie imbriquée sous un workspace (`@pascal-app/core/typescript`) : la racine fournit la même.
    if (segs.length > 1 && wsByName.has(segs[0])) continue
    // Alias (`typescript` → @typescript/typescript6 dans bun.lock) : la racine garde son TypeScript.
    if (e.name !== segs[segs.length - 1]) continue
    if (segs.length === 1 && e.name in rootDeps) {
      const spec = rootDeps[e.name]
      if (spec === e.version) setNested(segs, `$${e.name}`)
      else conflicts.push(`${e.name} : racine « ${spec} », bun.lock ${e.version}`)
      continue
    }
    setNested(segs, e.version)
  }
  return { overrides: Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b))), conflicts, keys, entry }
}

/** Compare package-lock.json à bun.lock : versions différentes et paquets absents. */
function report(lock, pkg) {
  if (!existsSync(NPM_LOCK)) {
    console.error('✗ package-lock.json absent : lancer npm install')
    process.exit(1)
  }
  const npm = JSON.parse(readFileSync(NPM_LOCK, 'utf8')).packages
  const installed = new Map()
  for (const [path, info] of Object.entries(npm)) {
    const at = path.lastIndexOf('node_modules/')
    if (at < 0 || info.link) continue
    const name = path.slice(at + 'node_modules/'.length)
    if (!installed.has(name)) installed.set(name, new Set())
    installed.get(name).add(info.version)
  }
  const { keys, entry } = reachedPackages(lock, pkg)
  const differ = []
  const absent = []
  for (const key of keys) {
    const e = entry(key)
    if (!e || !e.registry) continue
    const versions = installed.get(segments(key).at(-1))
    if (!versions) {
      // Paquets propres à un autre système (darwin, linux, wasm) : jamais installés sous Windows.
      if (!e.info.os && !e.info.cpu) absent.push(`${key}@${e.version}`)
    } else if (!versions.has(e.version)) differ.push(`${key} : bun ${e.version}, npm ${[...versions].join(', ')}`)
  }
  console.log(`Paquets de bun.lock atteints : ${keys.length}`)
  console.log(`Version de bun absente de l'installation npm (${differ.length}) :`)
  for (const d of differ) console.log(`  - ${d}`)
  console.log(`Absents de l'installation npm (${absent.length}) :`)
  for (const a of absent) console.log(`  - ${a}`)
}

function main() {
  if (!existsSync(BUN_LOCK)) {
    console.error(`✗ ${BUN_LOCK} introuvable`)
    process.exit(1)
  }
  const lock = readJsonc(BUN_LOCK)
  const pkg = JSON.parse(readFileSync(PKG, 'utf8'))
  if (process.argv.includes('--report')) return report(lock, pkg)

  const { overrides, conflicts } = buildOverrides(lock, pkg)
  const count = Object.keys(overrides).length
  if (conflicts.length) {
    console.log(`Dépendances directes de la racine à une autre version que bun.lock (${conflicts.length}) :`)
    for (const c of conflicts) console.log(`  - ${c}`)
  }
  if (process.argv.includes('--check')) {
    const same = JSON.stringify(pkg.overrides ?? {}) === JSON.stringify(overrides)
    console.log(same ? `✓ overrides à jour (${count} paquets)` : '✗ overrides à régénérer : node scripts/lock-versions-from-bun.mjs')
    process.exit(same ? 0 : 1)
  }
  pkg.overrides = overrides
  writeFileSync(PKG, `${JSON.stringify(pkg, null, 2)}\n`)
  console.log(`✓ ${count} overrides écrits dans package.json`)
}

main()
