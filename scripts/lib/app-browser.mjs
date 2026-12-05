// Fabrics lancé en mode local (sans compte) et piloté dans Chromium (playwright-core, déjà dans les paquets
// du dépôt). Partagé par `visual-3d.mjs` (comparaison de la vue 3D) et `check-display-units.mjs` (garde 2 de
// M24 bis : aucune longueur en m ni en mm à l'écran). Aucune nouvelle dépendance.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export const repo = join(import.meta.dirname, '..', '..')
const require = createRequire(join(repo, 'packages/pascal/package.json'))
export const { chromium } = require('playwright-core')

/** Codes de couleur du terminal (caractère d'échappement 27, puis « [ … m »). */
const ANSI_COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

/** Serveur Vite en mode local : sans compte Supabase, l'accueil s'ouvre sans connexion. */
export function startServer(port) {
  const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }
  const server = spawn(`npx vite --port ${port} --strictPort`, { cwd: repo, env, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('serveur Vite trop lent')), 120_000)
    server.stdout.on('data', (chunk) => {
      // Vite colore son adresse : codes de couleur retirés avant de la chercher.
      if (String(chunk).replace(ANSI_COLOR, '').includes(`localhost:${port}`)) {
        clearTimeout(timer)
        resolve(server)
      }
    })
    server.on('exit', (code) => reject(new Error(`Vite arrêté (${code})`)))
  })
}

export function stopServer(server, port) {
  if (process.platform !== 'win32') return void server.kill()
  // Windows : l'arbre du shell, puis ce qui écoute encore sur le port (Vite lancé par npx).
  spawnSync(`taskkill /pid ${server.pid} /T /F`, { shell: true, stdio: 'ignore' })
  const listening = spawnSync('netstat -ano', { shell: true, encoding: 'utf8' }).stdout ?? ''
  for (const line of listening.split(/\r?\n/)) {
    const match = line.match(new RegExp(`:${port}\\s.*LISTENING\\s+(\\d+)`))
    if (match) spawnSync(`taskkill /pid ${match[1]} /T /F`, { shell: true, stdio: 'ignore' })
  }
}

/** Chromium déjà installé pour Playwright sur cette machine (n'importe quelle version récente convient). */
export function installedChromium() {
  const root = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
  if (!existsSync(root)) return undefined
  const found = readdirSync(root).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse()
  for (const dir of found) {
    const exe = join(root, dir, 'chrome-win64', 'chrome.exe')
    if (existsSync(exe)) return exe
  }
  return undefined
}

export function launchBrowser() {
  return chromium.launch({ executablePath: installedChromium(), args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] })
}

/** Ouvre la maison d'exemple R+1 depuis l'accueil et attend l'éditeur. */
export async function openExampleHouse(page, port) {
  // Premier accès lent : Vite prépare les modules de l'éditeur (plusieurs minutes sur une machine chargée).
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded', timeout: 300_000 })
  await page.getByRole('button', { name: /Maison R\+1/ }).first().click({ timeout: 300_000 })
  await page.waitForURL(/\/p\//, { timeout: 60_000 })
  await page.locator('canvas').first().waitFor({ timeout: 60_000 })
}
