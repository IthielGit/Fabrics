// Versions Node des quelques fonctions de bun dont se servent les tests des modules (M24 bis, U3).
// Les tests venus de Pascal tournaient sous `bun test` ; ils tournent maintenant sous Vitest, dans Node.
// Ce fichier est installé comme `globalThis.Bun` (voir setup.ts) et comme module `bun` (alias Vitest),
// pour que ces tests gardent leur forme. Seules les fonctions réellement utilisées sont fournies.
//
// Lancer du TypeScript dans un processus séparé (`bun --eval`, `bun fichier.ts`) : le code est regroupé
// par esbuild (modules `@fabrics/*` lus dans leurs sources, paquets npm laissés externes) dans
// `node_modules/.cache/fabrics-tests/`, puis lancé par Node.
import { spawn as nodeSpawn, spawnSync as nodeSpawnSync, type SpawnSyncReturns } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, globSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build as esbuild, buildSync, type Plugin } from 'esbuild'

// Ce fichier sert aussi dans les scripts lancés à part (regroupés hors du dépôt) : on remonte donc
// jusqu'à la racine du dépôt, sinon on prend le dossier courant.
const REPO = (() => {
  let dir = dirname(fileURLToPath(import.meta.url))
  while (dirname(dir) !== dir) {
    if (existsSync(join(dir, 'vitest.modules.config.ts'))) return dir
    dir = dirname(dir)
  }
  return process.cwd()
})()
const TS_LOADER = pathToFileURL(join(REPO, 'tooling/vitest/ts-loader.mjs')).href
/** Valeur rendue par `Bun.which('bun')` : désigne « lancer ce TypeScript avec Node ». */
const BUN = 'bun'

/** `/C:/Users/My%20PC/…` (pathname d'une URL file: sous Windows) → chemin Windows. */
function normalizePath(path: string): string {
  if (/^\/[A-Za-z]:\//.test(path)) return decodeURIComponent(path.slice(1))
  if (path.startsWith('file:')) return fileURLToPath(path)
  return path
}

type ExportTarget = string | { import?: string; default?: string; types?: string }

/** Chaque export des modules `@fabrics/*` vers son fichier source (comme `vite.config.ts`). */
function fabricsAliases(): Record<string, string> {
  const aliases: Record<string, string> = {}
  for (const group of ['packages', 'plugins']) {
    for (const dir of readdirSync(join(REPO, group))) {
      const root = join(REPO, group, dir)
      if (!existsSync(join(root, 'package.json'))) continue
      const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
        name: string
        exports?: Record<string, ExportTarget>
        main?: string
      }
      for (const [subpath, target] of Object.entries(pkg.exports ?? { '.': pkg.main ?? './src/index.ts' })) {
        if (subpath.includes('*')) continue
        const file = typeof target === 'string' ? target : (target.import ?? target.default)
        if (!file || !/\.(m?js|tsx?)$/.test(file)) continue
        const source = join(root, file.replace(/^\.\/dist\//, './src/'))
        const found = /\.tsx?$/.test(source)
          ? source
          : ['.ts', '.tsx'].map((ext) => source.replace(/\.m?js$/, ext)).find((candidate) => existsSync(candidate))
        // Sans source (`geometry-script/sandbox`, fabriqué au build) : sa version construite, sinon
        // l'alias du paquet s'appliquerait au sous-chemin.
        const resolved = found && existsSync(found) ? found : join(root, file)
        if (existsSync(resolved)) aliases[pkg.name + subpath.slice(1)] = resolved
      }
    }
  }
  // Les scripts lancés à part qui importent `bun` reçoivent ce même fichier.
  aliases.bun = fileURLToPath(import.meta.url)
  return aliases
}

let aliasCache: Record<string, string> | null = null
const aliases = () => (aliasCache ??= fabricsAliases())

const COMMON = {
  bundle: true,
  write: false,
  platform: 'node' as const,
  format: 'esm' as const,
  jsx: 'automatic' as const,
  logLevel: 'silent' as const,
  define: { 'import.meta.env': 'process.env' },
}

type SpawnOptions = {
  cwd?: string
  env?: Record<string, string | undefined>
  stdin?: Buffer | string | 'pipe' | 'inherit' | 'ignore' | null
  stdout?: 'pipe' | 'inherit' | 'ignore'
  stderr?: 'pipe' | 'inherit' | 'ignore'
}

/**
 * Traduit une commande bun en commande Node : les fichiers TypeScript s'exécutent sur place grâce au
 * chargeur `ts-loader.mjs` (traduction à la volée, `@fabrics/*` vers les sources).
 */
function toNodeCommand(cmd: string[], cwd: string): string[] {
  const [program, ...all] = cmd
  const isTsRunner = program === BUN || program === process.execPath
  if (!isTsRunner) return cmd
  // Options propres à bun (`--tsconfig-override=…`) : sans objet ici.
  const remaining = all.filter((arg, index) => !(arg.startsWith('--tsconfig-override') && index === 0))
  const node = [process.execPath, '--import', TS_LOADER]
  // `--preload <fichier>` de bun : chargé avant le programme, comme `--import` de Node.
  while (remaining[0] === '--preload' && remaining[1]) {
    node.push('--import', pathToFileURL(resolve(cwd, remaining[1])).href)
    remaining.splice(0, 2)
  }
  const [first, ...rest] = remaining
  if (first === '--eval' || first === '-e') {
    const [code, ...args] = rest
    return [...node, evalFile(code ?? '', cwd), ...args]
  }
  if (first && /\.[cm]?tsx?$/.test(first)) return [...node, resolve(cwd, first), ...rest]
  if (program === process.execPath) return cmd
  throw new Error(`bun-compat : commande bun non prise en charge (${cmd.slice(0, 3).join(' ')})`)
}

/** Code de `bun -e` écrit dans un fichier du dossier courant (ses imports relatifs partent de là). */
function evalFile(code: string, cwd: string): string {
  const out = join(cwd, `.bun-compat-${createHash('sha1').update(code).digest('hex').slice(0, 16)}.tsx`)
  writeFileSync(out, code)
  temporaryFiles.add(out)
  return out
}

const temporaryFiles = new Set<string>()
process.on('exit', () => {
  for (const file of temporaryFiles) rmSync(file, { force: true })
})

/** Environnement d'un processus lancé : la table `@fabrics/*` pour le chargeur. */
function childEnv(env: Record<string, string | undefined> | undefined): NodeJS.ProcessEnv {
  return { ...(env ?? process.env), FABRICS_ALIASES: JSON.stringify(aliases()) }
}

/** `bun build <entrée> --target=node --packages=external --outfile=<sortie>`. */
function bunBuildCli(args: string[], cwd: string): SyncResult {
  const entry = args.find((arg) => !arg.startsWith('--'))!
  const outfile = args.find((arg) => arg.startsWith('--outfile='))?.slice('--outfile='.length)
  try {
    const result = buildSync({
      ...COMMON,
      alias: aliases(),
      packages: args.includes('--packages=external') ? 'external' : undefined,
      platform: args.includes('--target=browser') ? 'browser' : 'node',
      entryPoints: [resolve(cwd, entry)],
    })
    if (outfile) writeFileSync(resolve(cwd, outfile), result.outputFiles[0]!.text)
    return syncResult(0, '', '')
  } catch (error) {
    return syncResult(1, '', String(error))
  }
}

type SyncResult = { exitCode: number; success: boolean; stdout: Buffer; stderr: Buffer; signalCode: string | null }
const syncResult = (exitCode: number, stdout: string, stderr: string): SyncResult => ({
  exitCode,
  success: exitCode === 0,
  stdout: Buffer.from(stdout),
  stderr: Buffer.from(stderr),
  signalCode: null,
})

function normalizeArgs(cmdOrOptions: string[] | ({ cmd: string[] } & SpawnOptions), options?: SpawnOptions) {
  return Array.isArray(cmdOrOptions)
    ? { cmd: cmdOrOptions, options: options ?? {} }
    : { cmd: cmdOrOptions.cmd, options: cmdOrOptions }
}

function spawnSync(cmdOrOptions: string[] | ({ cmd: string[] } & SpawnOptions), maybeOptions?: SpawnOptions): SyncResult {
  const { cmd, options } = normalizeArgs(cmdOrOptions, maybeOptions)
  const cwd = options.cwd ?? process.cwd()
  if (cmd[0] === BUN && cmd[1] === 'build') return bunBuildCli(cmd.slice(2), cwd)
  const [program, ...args] = toNodeCommand(cmd, cwd)
  const input = Buffer.isBuffer(options.stdin) || typeof options.stdin === 'string' ? options.stdin : undefined
  const result: SpawnSyncReturns<Buffer> = nodeSpawnSync(program!, args, {
    cwd,
    env: childEnv(options.env as Record<string, string | undefined> | undefined),
    input,
    maxBuffer: 512 * 1024 * 1024,
  })
  return {
    exitCode: result.status ?? 1,
    success: result.status === 0,
    stdout: result.stdout ?? Buffer.alloc(0),
    stderr: result.stderr ?? Buffer.alloc(0),
    signalCode: result.signal,
  }
}

/**
 * Script lancé à part avec des modules simulés (`bun -e` + `vi.mock`, autrefois `mock.module`) : sous
 * Vitest, chaque fichier de test a déjà ses propres modules ; le script est donc écrit dans un fichier
 * temporaire et importé dans ce processus, après `vi.resetModules()`, avec `vi.doMock` (appliqué aux
 * imports qui suivent, comme dans le processus séparé d'origine).
 */
function runIsolatedScript(code: string, cwd: string) {
  const source = code
    .replace(/\bvi\.mock\(/g, 'vi.doMock(')
    .replace(/"(file:\/\/\/[^"]+)"/g, (_m, url: string) => JSON.stringify(fileURLToPath(url).replaceAll('\\', '/')))
  const file = join(cwd, `.isolated-${createHash('sha1').update(source).digest('hex').slice(0, 12)}.tsx`)
  writeFileSync(file, source)
  let stderr = ''
  const exited = (async () => {
    // Importé ici seulement : hors de Vitest (scripts lancés à part), ce fichier ne charge pas vitest.
    const { vi } = await import('vitest')
    vi.resetModules()
    try {
      await import(/* @vite-ignore */ file)
      return 0
    } catch (error) {
      stderr = error instanceof Error ? (error.stack ?? error.message) : String(error)
      return 1
    } finally {
      vi.doUnmock('react')
      vi.resetModules()
      try {
        await import('node:fs').then((fs) => fs.rmSync(file, { force: true }))
      } catch {}
    }
  })()
  const textStream = (read: () => string) =>
    new ReadableStream<Uint8Array>({
      async start(controller) {
        await exited
        controller.enqueue(new TextEncoder().encode(read()))
        controller.close()
      },
    })
  return { pid: 0, exited, stdout: textStream(() => ''), stderr: textStream(() => stderr), stdin: null, kill() {}, exitCode: null }
}

function spawn(cmdOrOptions: string[] | ({ cmd: string[] } & SpawnOptions), maybeOptions?: SpawnOptions) {
  const { cmd, options } = normalizeArgs(cmdOrOptions, maybeOptions)
  const cwd = options.cwd ?? process.cwd()
  if (cmd[0] === BUN && (cmd[1] === '-e' || cmd[1] === '--eval') && /from ['"]vitest['"]/.test(cmd[2] ?? '')) {
    return runIsolatedScript(cmd[2]!, normalizePath(cwd))
  }
  const [program, ...args] = toNodeCommand(cmd, cwd)
  const stdinIsData = Buffer.isBuffer(options.stdin) || typeof options.stdin === 'string'
  const child = nodeSpawn(program!, args, {
    cwd,
    env: childEnv(options.env as Record<string, string | undefined> | undefined),
    stdio: [stdinIsData || options.stdin === 'pipe' ? 'pipe' : 'ignore', options.stdout ?? 'pipe', options.stderr ?? 'pipe'],
  })
  if (stdinIsData) child.stdin!.end(options.stdin)
  const exited = new Promise<number>((done) => child.on('close', (code) => done(code ?? 1)))
  const toWeb = (stream: Readable | null) => (stream ? (Readable.toWeb(stream) as ReadableStream<Uint8Array>) : null)
  return {
    pid: child.pid,
    exited,
    stdout: toWeb(child.stdout),
    stderr: toWeb(child.stderr),
    stdin: child.stdin,
    kill: (signal?: NodeJS.Signals | number) => child.kill(signal),
    get exitCode() {
      return child.exitCode
    },
  }
}

function file(path: string | URL) {
  const target = normalizePath(path instanceof URL ? fileURLToPath(path) : path)
  return {
    text: async () => readFileSync(target, 'utf8'),
    json: async () => JSON.parse(readFileSync(target, 'utf8')) as unknown,
    arrayBuffer: async () => {
      const bytes = readFileSync(target)
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    },
    bytes: async () => new Uint8Array(readFileSync(target)),
    exists: async () => existsSync(target),
    get size() {
      return readFileSync(target).byteLength
    },
  }
}

async function write(path: string, data: string | Uint8Array | ArrayBuffer) {
  const bytes = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data as ArrayBuffer)
  writeFileSync(normalizePath(path), bytes)
  return bytes.byteLength
}

class Glob {
  constructor(private readonly pattern: string) {}
  private list(options?: string | { cwd?: string; onlyFiles?: boolean }) {
    const cwd = normalizePath(typeof options === 'string' ? options : (options?.cwd ?? process.cwd()))
    return globSync(this.pattern, { cwd }).map((path) => path.replaceAll('\\', '/'))
  }
  scanSync(options?: string | { cwd?: string; onlyFiles?: boolean }) {
    return this.list(options)[Symbol.iterator]()
  }
  async *scan(options?: string | { cwd?: string; onlyFiles?: boolean }) {
    yield* this.list(options)
  }
  match(path: string) {
    return globSync(this.pattern, { cwd: dirname(path) }).length > 0
  }
}

type BunBuildPlugin = {
  name: string
  setup(builder: { onLoad: (opts: { filter: RegExp }, cb: (args: { path: string }) => unknown) => void }): void
}

/** `Bun.build` : regroupement complet (comme bun), modules `@fabrics/*` lus dans leurs sources. */
async function build(options: { entrypoints: string[]; target?: 'node' | 'browser' | 'bun'; plugins?: BunBuildPlugin[] }) {
  const plugins: Plugin[] = (options.plugins ?? []).map((plugin) => ({
    name: plugin.name,
    setup(builder) {
      plugin.setup({
        onLoad: (opts, cb) => builder.onLoad(opts, (args) => (cb(args) as undefined) ?? undefined),
      })
    },
  }))
  try {
    const result = await esbuild({
      ...COMMON,
      alias: aliases(),
      platform: options.target === 'browser' ? 'browser' : 'node',
      entryPoints: options.entrypoints.map(normalizePath),
      plugins,
    })
    return {
      success: true,
      logs: [],
      outputs: result.outputFiles.map((output) => ({ path: output.path, text: async () => output.text })),
    }
  } catch (error) {
    return { success: false, logs: [error], outputs: [] }
  }
}

function freePortSync(hostname: string): number {
  const code = `const s=require('node:net').createServer();s.listen(0,${JSON.stringify(hostname)},()=>{process.stdout.write(String(s.address().port));s.close()})`
  const out = nodeSpawnSync(process.execPath, ['-e', code], { encoding: 'utf8' })
  return Number(out.stdout)
}

/** `Bun.serve` réduit : un serveur HTTP local dont `fetch` reçoit une `Request` standard. */
function serve(options: { port?: number; hostname?: string; fetch: (request: Request) => Response | Promise<Response> }) {
  const server = createServer(async (req: IncomingMessage, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const host = options.hostname ?? '127.0.0.1'
    const request = new Request(`http://${host}${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined,
    })
    const response = await options.fetch(request)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  })
  // bun connaît le port tout de suite ; Node seulement après `listen`. On choisit donc un port
  // libre de façon synchrone (petit processus Node) avant d'écouter.
  const hostname = options.hostname ?? '127.0.0.1'
  const port = options.port || freePortSync(hostname)
  server.listen(port, hostname)
  return {
    port,
    hostname,
    url: new URL(`http://${hostname}:${port}/`),
    stop: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}

/** Égalité profonde de bun (non stricte : une propriété `undefined` vaut une propriété absente). */
function deepEquals(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false
    for (const [key, value] of a) if (!b.has(key) || !deepEquals(value, b.get(key))) return false
    return true
  }
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false
    for (const value of a) if (!b.has(value)) return false
    return true
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (!deepEquals((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false
  }
  return true
}

const sleep = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms))
const which = (name: string) => (name === 'bun' ? BUN : name)
const gc = () => (globalThis as { gc?: () => void }).gc?.()
const resolveSync = (specifier: string, from: string) =>
  isAbsolute(specifier) ? specifier : fileURLToPath(import.meta.resolve(specifier, `file://${from}/`))

export const Bun = { spawnSync, spawn, file, write, Glob, build, serve, deepEquals, sleep, which, gc, resolveSync, env: process.env }
export { build, deepEquals, file, gc, Glob, resolveSync, serve, sleep, spawn, spawnSync, which, write }
export default Bun
