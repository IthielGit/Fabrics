// Mesure du chargement (lot Performance 2 « Alléger ») : `npm run measure:load` (`-- --dev` ou `-- --prod`
// pour un seul mode). Fabrics est lancé en mode local (sans compte Supabase), puis Chromium (playwright-core,
// dépendance de développement de la racine) ouvre trois parcours : l'accueil, « Nouveau plan », la maison d'exemple.
// Pour chacun : fichiers téléchargés, poids du JavaScript, présence du moteur de Fabrics, plus long blocage de
// la page (« long task » du navigateur) et temps jusqu'à l'éditeur prêt.
//
// Mesure indicative, hors de `check:all` : les durées varient avec la machine (voir M24, 24.5). Le contrôle
// automatique repose sur les tailles de fichiers (`scripts/check-weight.mjs`).
//
// Le serveur de mesure a son propre cache Vite (`tmp/vite-measure`) : il ne refait pas celui du
// `npm run dev` de l'utilisateur (les variables Supabase vides changent la configuration).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const repo = join(import.meta.dirname, '..')
const require = createRequire(join(repo, 'package.json'))
const { chromium } = require('playwright-core')

const DEV_PORT = 5196
const PROD_PORT = 5195
const ONLY_DEV = process.argv.includes('--dev')
const ONLY_PROD = process.argv.includes('--prod')
const ANSI_COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')
const LOCAL_ENV = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', FABRICS_VITE_CACHE: 'tmp/vite-measure' }
/** Fichiers du moteur de Fabrics et de three.js : l'accueil ne doit en charger aucun (lot 2). */
const ENGINE_FILE = /assets\/(fabrics|three)-|@fabrics_(core|editor|viewer|nodes)\.js|three\.(module|core|webgpu)|\/packages\/(core|editor|viewer|nodes)\//

function run(command, env) {
  const result = spawnSync(command, { cwd: repo, env, shell: true, stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`échec : ${command}`)
}

function startServer(command, port) {
  const server = spawn(command, { cwd: repo, env: LOCAL_ENV, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('serveur trop lent')), 120_000)
    const onData = (chunk) => {
      if (String(chunk).replace(ANSI_COLOR, '').includes(`localhost:${port}`)) {
        clearTimeout(timer)
        resolve(server)
      }
    }
    server.stdout.on('data', onData)
    server.on('exit', (code) => reject(new Error(`serveur arrêté (${code})`)))
  })
}

function stopServer(server, port) {
  if (process.platform !== 'win32') return void server.kill()
  spawnSync(`taskkill /pid ${server.pid} /T /F`, { shell: true, stdio: 'ignore' })
  const listening = spawnSync('netstat -ano', { shell: true, encoding: 'utf8' }).stdout ?? ''
  for (const line of listening.split(/\r?\n/)) {
    const match = line.match(new RegExp(`:${port}\\s.*LISTENING\\s+(\\d+)`))
    if (match) spawnSync(`taskkill /pid ${match[1]} /T /F`, { shell: true, stdio: 'ignore' })
  }
}

function installedChromium() {
  const root = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
  if (!existsSync(root)) return undefined
  for (const dir of readdirSync(root).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse()) {
    const exe = join(root, dir, 'chrome-win64', 'chrome.exe')
    if (existsSync(exe)) return exe
  }
  return undefined
}

/** Page neuve (cache du navigateur vide) qui note les fichiers reçus et les blocages de plus de 50 ms. */
async function newTrackedPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await context.addInitScript(() => {
    window.__longTasks = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(entry.duration)
    }).observe({ type: 'longtask', buffered: true })
  })
  const page = await context.newPage()
  const files = []
  page.on('response', async (response) => {
    const url = response.url()
    if (!url.startsWith('http://localhost')) return
    const type = response.headers()['content-type'] ?? ''
    let size = Number(response.headers()['content-length'] ?? 0)
    if (!size && type.includes('javascript')) size = (await response.body().catch(() => Buffer.alloc(0))).length
    files.push({ url, js: type.includes('javascript'), size })
  })
  return { context, page, files }
}

async function summary(page, files, started) {
  const longTasks = await page.evaluate(() => window.__longTasks)
  const js = files.filter((file) => file.js)
  return {
    secondes: ((Date.now() - started) / 1000).toFixed(1),
    fichiers: files.length,
    'JS (Mo)': (js.reduce((total, file) => total + file.size, 0) / 1e6).toFixed(1),
    moteur: files.some((file) => ENGINE_FILE.test(file.url)) ? 'oui' : 'non',
    'blocage max (ms)': Math.round(Math.max(0, ...longTasks)),
    'blocages > 1 s': longTasks.filter((duration) => duration > 1000).length,
  }
}

async function measureHome(browser, base) {
  const { context, page, files } = await newTrackedPage(browser)
  const started = Date.now()
  await page.goto(base, { waitUntil: 'load', timeout: 300_000 })
  await page.getByRole('button', { name: /Nouveau plan/ }).first().waitFor({ timeout: 300_000 })
  await page.waitForTimeout(1500)
  const result = await summary(page, files, started)
  await context.close()
  return result
}

/** Depuis l'accueil chargé : clic, puis attente de l'éditeur (barre latérale de Fabrics et 3D). */
async function measureOpen(browser, base, button) {
  const { context, page, files } = await newTrackedPage(browser)
  await page.goto(base, { waitUntil: 'load', timeout: 300_000 })
  await page.getByRole('button', { name: button }).first().waitFor({ timeout: 300_000 })
  await page.waitForTimeout(1000)
  files.length = 0
  await page.evaluate(() => (window.__longTasks = []))
  const started = Date.now()
  await page.getByRole('button', { name: button }).first().click()
  await page.waitForURL(/\/p\//, { timeout: 120_000 })
  await page.locator('canvas').first().waitFor({ timeout: 120_000 })
  // Éditeur prêt : plus aucun fichier demandé pendant 2 s.
  let count = -1
  while (count !== files.length) {
    count = files.length
    await page.waitForTimeout(2000)
  }
  const result = await summary(page, files, started)
  result.secondes = (Number(result.secondes) - 2).toFixed(1)
  await context.close()
  return result
}

async function measure(label, base) {
  const browser = await chromium.launch({ executablePath: installedChromium() })
  try {
    // Premier passage pour chauffer le serveur (préparation des modules en développement), non compté.
    const warm = await browser.newPage()
    await warm.goto(base, { waitUntil: 'load', timeout: 300_000 })
    await warm.getByRole('button', { name: /Nouveau plan/ }).first().click({ timeout: 300_000 })
    await warm.locator('canvas').first().waitFor({ timeout: 300_000 })
    await warm.waitForTimeout(3000)
    await warm.close()
    const rows = {
      Accueil: await measureHome(browser, base),
      'Nouveau plan': await measureOpen(browser, base, /Nouveau plan/),
      'Maison R+1': await measureOpen(browser, base, /Maison R\+1/),
    }
    console.log(`\n${label}`)
    console.table(rows)
  } finally {
    await browser.close()
  }
}

if (!ONLY_PROD) {
  const server = await startServer(`npx vite --port ${DEV_PORT} --strictPort`, DEV_PORT)
  try {
    await measure('Développement (npm run dev)', `http://localhost:${DEV_PORT}/`)
  } finally {
    stopServer(server, DEV_PORT)
  }
}
if (!ONLY_DEV) {
  run('npx vite build --outDir tmp/measure-dist --emptyOutDir', LOCAL_ENV)
  const server = await startServer(`npx vite preview --outDir tmp/measure-dist --port ${PROD_PORT} --strictPort`, PROD_PORT)
  try {
    await measure('Production (comme en ligne)', `http://localhost:${PROD_PORT}/`)
  } finally {
    stopServer(server, PROD_PORT)
  }
}
process.exit(0)
