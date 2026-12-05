// Garde 2 de M24 bis (ADR 0008) : test d'affichage réel. `npm run check:display` (`-- --update` pour
// réécrire la référence des écarts connus).
//
// Ouvre la maison d'exemple R+1 dans Chromium, passe par la vue 3D, la vue 2D, les panneaux Métrés et
// Contrôles, et lit tout ce qui s'affiche : texte de la page, textes SVG du plan, valeurs des champs,
// infobulles et libellés d'accessibilité. Échoue sur toute longueur écrite en m ou en mm (« 8.02m »,
// « 2800 mm ») qui n'est pas déjà dans la référence `baseline/unified/display-units.json` : un nouvel
// écart bloque, un écart corrigé est signalé (référence à mettre à jour). Les surfaces (m²) et les
// volumes (m³) sont permis. C'est ce test qui aurait attrapé les « 8.02m » du 2026-12-05.
//
// Les exports PDF et DXF seront ajoutés au lot U1 (doublons A1 à A5).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchBrowser, openExampleHouse, repo, startServer, stopServer } from './lib/app-browser.mjs'

const PORT = 5198
const UPDATE = process.argv.includes('--update')
const REFERENCE = join(repo, 'baseline/unified/display-units.json')
const OUTPUT = join(repo, 'tmp/display')

/** Une longueur en m ou en mm : nombre, espace facultative, unité, sans ² ni ³ ni lettre après. */
const METRIC_LENGTH = /(?<![\w.,])\d+(?:[.,]\d+)?\s?(?:mm|m)(?![²³\p{L}\d])/gu

/** Tout ce que l'utilisateur peut lire dans la page. */
function readScreen() {
  const parts = [document.body.innerText]
  for (const t of document.querySelectorAll('svg text')) parts.push(t.textContent ?? '')
  for (const input of document.querySelectorAll('input, textarea')) parts.push(input.value)
  for (const el of document.querySelectorAll('[title], [aria-label], [placeholder]')) {
    for (const name of ['title', 'aria-label', 'placeholder']) {
      const value = el.getAttribute(name)
      if (value) parts.push(value)
    }
  }
  return parts.join('\n')
}

/** Les longueurs en m ou en mm d'un texte, chacune avec un peu de contexte pour la retrouver. */
export function metricLengths(text) {
  const found = new Set()
  for (const line of text.split(/\r?\n/)) {
    for (const match of line.matchAll(METRIC_LENGTH)) {
      const start = Math.max(0, match.index - 25)
      found.add(line.slice(start, match.index + match[0].length + 10).trim())
    }
  }
  return found
}

async function settle(page, ms = 2500) {
  await page.mouse.move(5, 895)
  await page.waitForTimeout(ms)
}

/** Les écrans parcourus : nom, puis action qui y mène depuis l'écran précédent. */
const SCREENS = [
  ['vue 3D', async () => {}],
  ['vue 2D', async (page) => page.getByText('2D', { exact: true }).first().click()],
  ['panneau Métrés', async (page) => page.getByRole('button', { name: 'Métrés' }).first().click()],
  ['panneau Contrôles', async (page) => page.getByRole('button', { name: 'Contrôles' }).first().click()],
]

const server = await startServer(PORT)
const browser = await launchBrowser()
let exitCode = 0
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await openExampleHouse(page, PORT)
  await settle(page, 8000)
  mkdirSync(OUTPUT, { recursive: true })
  /** Écart → écrans où il apparaît. */
  const findings = new Map()
  for (const [name, go] of SCREENS) {
    await go(page)
    await settle(page)
    await page.screenshot({ path: join(OUTPUT, `${name.replace(/\s+/g, '-')}.png`) })
    if (name === 'vue 2D') {
      // Garde-fou : si le plan n'est plus lu (cotes absentes), le test ne doit pas passer en silence.
      const dimensions = await page.evaluate(
        () => [...document.querySelectorAll('[data-floorplan-scene] text')].filter((t) => /\d/.test(t.textContent ?? '')).length,
      )
      if (dimensions < 5) throw new Error(`vue 2D : ${dimensions} cote(s) lue(s), le plan n'est pas lu`)
    }
    for (const found of metricLengths(await page.evaluate(readScreen))) {
      findings.set(found, [...(findings.get(found) ?? []), name])
    }
  }
  const current = [...findings.keys()].sort()
  if (UPDATE || !existsSync(REFERENCE)) {
    mkdirSync(join(repo, 'baseline/unified'), { recursive: true })
    writeFileSync(REFERENCE, `${JSON.stringify({ known: current }, null, 2)}\n`)
    console.log(`Référence écrite (${current.length} écart(s) connu(s)) : ${REFERENCE}`)
  } else {
    const known = new Set(JSON.parse(readFileSync(REFERENCE, 'utf8')).known)
    const added = current.filter((f) => !known.has(f))
    const fixed = [...known].filter((f) => !findings.has(f))
    if (fixed.length) {
      console.log(`${fixed.length} écart(s) corrigé(s) (lancer \`npm run check:display -- --update\`) :`)
      for (const f of fixed) console.log(`  + ${f}`)
    }
    if (added.length) {
      console.log(`${added.length} NOUVELLE(S) LONGUEUR(S) en m ou en mm à l'écran :`)
      for (const f of added) console.log(`  - « ${f} » (${findings.get(f).join(', ')})`)
      exitCode = 1
    } else {
      console.log(`Affichage : aucune nouvelle longueur en m ou en mm (${current.length} écart(s) connu(s), à corriger en U4).`)
    }
  }
  console.log(`Captures : ${OUTPUT}`)
} catch (error) {
  console.error("Test d'affichage impossible :", error.message)
  exitCode = 1
} finally {
  await browser.close()
  stopServer(server, PORT)
}
process.exit(exitCode)
