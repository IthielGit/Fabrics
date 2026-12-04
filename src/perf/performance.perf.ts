/**
 * Mesures de performance (M24, 24.5, D24-1) : `npm run check:perf` mesure les plans de 1 000, 5 000
 * et 10 000 éléments face aux seuils (à lancer PC branché, sans autre gros programme ouvert) ;
 * `check:all` lance `PERF_QUICK=1` : contrôle de croissance entre 500 et 1 000 éléments (ci-dessous).
 *
 * Mesuré dans Node, sur des plans générés (24.4), la partie calcul de chaque action de D24-1 :
 * - ouvrir : lire le projet enregistré (JSON) et recalculer sa vue depuis la scène ;
 * - recalcul : métrés, quantitatif et DQE après le déplacement d'un mur (« Métrés et DQE à jour ») ;
 *   les contrôles, calculés en différé sans bloquer la saisie, sont mesurés à part (sans seuil) ;
 * - exports : XLSX, PDF des métrés, IFC.
 * L'affichage à l'écran (« une modification apparaît ») se mesure dans le navigateur (rapport).
 * Chaque mesure = médiane de 3 essais. Le tableau est écrit dans `tmp/perf/perf.md`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { metresTables, prepareMetres } from '../components/editor/exportMetres'
import { migrateProject, toStoredProject } from '../features/documents/migrations'
import { buildMetresPdf } from '../features/export/metresPdf'
import { buildMetresXlsx } from '../features/export/metresXlsx'
import { sheetSize } from '../features/export/pdfLayout'
import { buildFabricsIfc } from '../features/ifc/exportIfc'
import { planControls } from '../features/measurements/controls'
import { computeBuildingMeasurements } from '../features/measurements/measurements'
import { computeQuantities } from '../features/measurements/quantities/quantitySet'
import type { WorkItem } from '../features/pricing/model'
import { projectEstimate } from '../features/pricing/projectEstimate'
import { EMPTY_FILTER, type PricingRule } from '../features/pricing/rules'
import { planToScene } from '../features/scene/sceneBinding'
import type { PlanScene, SceneNodeData } from '../features/scene/sceneTypes'
import { sceneToFabricsView } from '../features/scene/view/toFabricsView'
import { generatePlan } from '../features/testing/planGenerator'
import type { FabricsDocument, Project } from '../types/document'

/** Seuils D24-1 (ms) : ouvrir, recalcul (métrés et DQE), XLSX, PDF, IFC. */
const THRESHOLDS: Record<number, { open: number; recalc: number; xlsx: number; pdf: number; ifc: number }> = {
  1000: { open: 1000, recalc: 200, xlsx: 1000, pdf: 3000, ifc: 5000 },
  5000: { open: 3000, recalc: 500, xlsx: 3000, pdf: 10000, ifc: 15000 },
  10000: { open: 6000, recalc: 1000, xlsx: 6000, pdf: 20000, ifc: 30000 },
}
/**
 * `PERF_QUICK=1` (dans `check:all`) : pas de seuil en millisecondes, qui dépend trop de la machine
 * (batterie, autres programmes). On vérifie la croissance : un plan deux fois plus grand ne doit pas
 * coûter plus de `MAX_GROWTH` fois plus. Un calcul qui compare tout à tout (temps × 4) est repéré ;
 * c'est ce défaut que 24.5 a corrigé (couverture des pièces, chevauchements, emprise, PDF).
 */
const QUICK = process.env.PERF_QUICK === '1'
const SIZES = QUICK ? [500, 1000] : [1000, 5000, 10000]
const MAX_GROWTH = 3.5
const NOW = new Date('2026-11-28T00:00:00Z')

const work: WorkItem = { id: 'MAC', libraryId: 'lib', code: 'MAC', category: 'Gros œuvre', designation: 'Maçonnerie', unit: 'm²', priceHt: 450000n, referencePrice: null, sourceCoefficient: '', output: '', components: [], sourceRow: '', sourceKey: '', updatedByEmail: '', updatedAt: '' }
const rule: PricingRule = { id: 'r', libraryId: 'lib', name: 'murs', quantityCode: 'wall.netArea', filter: EMPTY_FILTER, workItemId: 'MAC', wasteBp: 0, enabled: true, position: 0, updatedByEmail: '', updatedAt: '' }

async function median(run: () => unknown | Promise<unknown>): Promise<number> {
  const times: number[] = []
  for (let i = 0; i < 3; i++) {
    const start = performance.now()
    await run()
    times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)[1]
}

/** Le même plan avec un mur déplacé de 100 mm (une modification de l'utilisateur). */
function moveOneWall(document: FabricsDocument): FabricsDocument {
  const index = document.elements.findIndex((el) => el.type === 'wall')
  const elements = [...document.elements]
  const wall = elements[index] as { points: number[] }
  elements[index] = { ...elements[index], points: wall.points.map((v, i) => (i % 2 === 0 ? v + 100 : v)) } as (typeof elements)[number]
  return { ...document, elements }
}

/** La même modification dans la scène : un nouveau nœud de mur (déplacé de 0,1 m), le reste inchangé. */
function moveOneSceneWall(scene: PlanScene): PlanScene {
  const wall = Object.values(scene.nodes).find((node) => node.type === 'wall') as (SceneNodeData & { start: [number, number]; end: [number, number] }) | undefined
  if (!wall) return scene
  const moved = { ...wall, start: [wall.start[0] + 0.1, wall.start[1]], end: [wall.end[0] + 0.1, wall.end[1]] }
  return { ...scene, nodes: { ...scene.nodes, [wall.id]: moved } }
}

const rows: string[] = []
type Measured = { open: number; recalc: number; controls: number; xlsx: number; pdf: number; ifc: number }

async function measure(size: number): Promise<Measured> {
  const generated = generatePlan({ seed: 24, elements: size })
  const scene = planToScene(generated)
  const document = sceneToFabricsView(scene)
  const project: Project = { id: 'p', name: `Essai ${size}`, kind: 'plan', document, scene, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }
  const stored = JSON.stringify(await toStoredProject(project))
  {
    // Bloc gardé pour l'ordre des mesures (ouvrir, recalcul, contrôles, exports).
    const open = await median(() => migrateProject(JSON.parse(stored)))
    // Chaque essai part d'une nouvelle modification (nouveaux objets) : les calculs mis en cache
    // pour un plan inchangé (M24, 24.5) ne faussent pas la mesure.
    const edits = () => ({ edited: moveOneWall(document), editedScene: moveOneSceneWall(scene) })
    const recalc = await median(() => {
      const { edited, editedScene } = edits()
      const building = computeBuildingMeasurements(edited)
      computeQuantities({ document: edited, scene: editedScene, building })
      projectEstimate({ document: edited, scene: editedScene, building, rules: [rule], workItems: [work], settings: { a1Bp: 500, a2Bp: 500, a3Bp: 0, vatRateBp: 2000 } })
    })
    const controls = await median(() => {
      const { edited } = edits()
      planControls({ document: edited, building: computeBuildingMeasurements(edited) })
    })
    const { building, furniture, quantities } = prepareMetres(project, { scope: 'building', includeFurniture: true, activeLevelId: null })
    const tables = metresTables(building, furniture, 'execution', 'building', quantities)
    const xlsx = await median(() => buildMetresXlsx(tables))
    const labels = { title: 'Métrés', units: 'mm', note: '', continued: 'suite', cartouche: { projectName: 'Essai', subtitle: 'Métrés', dateLabel: 'Date', date: '28/11/2026', sheetLabel: 'Feuille', sheet: 'A4', pageLabel: 'Page' } }
    const pdf = await median(() => buildMetresPdf(tables, sheetSize('a4', 'landscape'), labels))
    const ifc = await median(() => buildFabricsIfc(scene, { projectName: 'Essai', labels: { levelSlab: 'Dalle' }, timestamp: NOW }))
    return { open, recalc, controls, xlsx, pdf, ifc }
  }
}

function writeReport(lines: string[]) {
  mkdirSync('tmp/perf', { recursive: true })
  writeFileSync(QUICK ? 'tmp/perf/perf-quick.md' : 'tmp/perf/perf.md', `${lines.join('\n')}\n`)
}

describe.runIf(!QUICK).each(SIZES)('plan de %i éléments', (size) => {
  it('mesures face aux seuils D24-1', async () => {
    const measured = await measure(size)
    const limit = THRESHOLDS[size]
    const cell = (key: keyof typeof limit) => `${Math.round(measured[key])} / ${limit[key]}${measured[key] <= limit[key] ? '' : ' ✗'}`
    rows.push(`| ${size} | ${cell('open')} | ${cell('recalc')} | ${Math.round(measured.controls)} | ${cell('xlsx')} | ${cell('pdf')} | ${cell('ifc')} |`)
    writeReport([
      '| Éléments | Ouvrir | Métrés et DQE | Contrôles (différés) | XLSX | PDF | IFC |',
      '|---|---|---|---|---|---|---|',
      ...rows,
      '',
      'Temps mesuré / seuil, en ms (médiane de 3) ; ✗ = seuil manqué.',
    ])
    for (const key of Object.keys(limit) as (keyof typeof limit)[]) {
      expect(measured[key], `${key} (${size} éléments)`).toBeLessThanOrEqual(limit[key])
    }
  }, 1_800_000)
})

describe.runIf(QUICK)('croissance du temps de calcul (check:all)', () => {
  it(`un plan deux fois plus grand coûte au plus ${MAX_GROWTH} fois plus`, async () => {
    const [small, large] = SIZES
    const a = await measure(small)
    const b = await measure(large)
    const keys = Object.keys(a) as (keyof Measured)[]
    writeReport([
      `| Action | ${small} éléments (ms) | ${large} éléments (ms) | Rapport |`,
      '|---|---|---|---|',
      ...keys.map((key) => `| ${key} | ${Math.round(a[key])} | ${Math.round(b[key])} | ${(b[key] / a[key]).toFixed(2)} |`),
    ])
    for (const key of keys) {
      // En dessous de 20 ms, le bruit de mesure domine : pas de rapport.
      if (b[key] < 20) continue
      expect(b[key] / a[key], `${key} : ${Math.round(a[key])} → ${Math.round(b[key])} ms`).toBeLessThanOrEqual(MAX_GROWTH)
    }
  }, 600_000)
})
