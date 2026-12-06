// Comparaison visuelle de la vue 3D (M24, 24.4) : `npm run check:visual` (`-- --update` pour refaire la
// référence). Hors de `check:all` : le rendu 3D change d'une machine et d'un pilote graphique à l'autre ;
// la référence est prise sur la machine de l'utilisateur et comparée avec une tolérance.
//
// Déroulé : Fabrics lancé en mode local (sans compte), maison d'exemple R+1 ouverte depuis l'accueil,
// vue 3D attendue jusqu'à ce qu'elle ne bouge plus, capture, comparaison pixel par pixel dans Chromium
// (playwright-core, dépendance de développement de la racine). Aucune nouvelle dépendance.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchBrowser, openExampleHouse, repo, startServer, stopServer } from './lib/app-browser.mjs'

const PORT = 5199
const UPDATE = process.argv.includes('--update')
const REFERENCE = join(repo, 'baseline/visual/example-3d.png')
const OUTPUT = join(repo, 'tmp/visual')
/** Un pixel « diffère » au-delà de cet écart sur un canal (0 à 255). */
const CHANNEL_TOLERANCE = 40
/** Part maximale de pixels qui diffèrent (anticrénelage, ombres douces). */
const MAX_DIFF_RATIO = 0.03

async function settledCapture(page) {
  // La vue est stable quand deux captures à 1,5 s d'intervalle sont identiques (animation finie).
  let previous = null
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1500)
    const shot = await page.screenshot()
    if (previous && shot.equals(previous)) return shot
    previous = shot
  }
  return previous
}

/** Part de pixels qui diffèrent, calculée dans la page (canvas) : pas de décodeur PNG à ajouter. */
async function diffRatio(page, a, b) {
  return page.evaluate(
    async ({ a, b, tolerance }) => {
      const load = (data) =>
        new Promise((resolve, reject) => {
          const image = new Image()
          image.onload = () => resolve(image)
          image.onerror = reject
          image.src = `data:image/png;base64,${data}`
        })
      const [ia, ib] = await Promise.all([load(a), load(b)])
      if (ia.width !== ib.width || ia.height !== ib.height) return 1
      const pixels = (image) => {
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d')
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, image.width, image.height).data
      }
      const pa = pixels(ia)
      const pb = pixels(ib)
      let different = 0
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.abs(pa[i] - pb[i]) > tolerance || Math.abs(pa[i + 1] - pb[i + 1]) > tolerance || Math.abs(pa[i + 2] - pb[i + 2]) > tolerance) different++
      }
      return different / (pa.length / 4)
    },
    { a: a.toString('base64'), b: b.toString('base64'), tolerance: CHANNEL_TOLERANCE },
  )
}

const server = await startServer(PORT)
let exitCode = 0
const browser = await launchBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  await openExampleHouse(page, PORT)
  // Vue fixée : souris hors de la scène (pas d'étiquette de survol), puis « Z F » cadre tout le bâtiment
  // (raccourci D82), une fois le chargement fini.
  await page.mouse.move(1270, 795)
  await settledCapture(page)
  await page.keyboard.press('z')
  await page.keyboard.press('f')
  const shot = await settledCapture(page)
  mkdirSync(OUTPUT, { recursive: true })
  writeFileSync(join(OUTPUT, 'example-3d.png'), shot)
  if (UPDATE || !existsSync(REFERENCE)) {
    mkdirSync(join(repo, 'baseline/visual'), { recursive: true })
    writeFileSync(REFERENCE, shot)
    console.log(`Référence enregistrée : ${REFERENCE}`)
  } else {
    const ratio = await diffRatio(page, shot, readFileSync(REFERENCE))
    const ok = ratio <= MAX_DIFF_RATIO
    console.log(`${ok ? 'OK ' : 'ÉCHEC'} vue 3D de la maison d'exemple : ${(ratio * 100).toFixed(2)} % de pixels différents (tolérance ${MAX_DIFF_RATIO * 100} %)`)
    console.log(`Capture : ${join(OUTPUT, 'example-3d.png')}`)
    if (!ok) exitCode = 1
  }
} catch (error) {
  console.error('Comparaison visuelle impossible :', error.message)
  exitCode = 1
} finally {
  await browser.close()
  stopServer(server, PORT)
}
process.exit(exitCode)
