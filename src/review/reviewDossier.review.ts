/**
 * Dossier de revue unique des gates G3, G4 et G7 (M24, 24.6, D24-6) : `npm run review:dossier`.
 *
 * Pour HOUSE-01 et le petit immeuble IMM-01 (plans passés par la scène Pascal, comme un vrai projet),
 * écrit dans `tmp/review-M24/` : la planche de chaque niveau (PDF vectoriel à l'échelle, cotation
 * Exécution, tableau des surfaces), le PDF des métrés Client et Exécution, le classeur XLSX des
 * métrés Exécution et l'IFC. Le DQE n'est pas produit ici : ses prix viennent de la bibliothèque de
 * l'utilisateur (jamais inventés) ; il s'exporte depuis l'application (`docs/phases/M24-review.md`).
 *
 * Mêmes fonctions que l'application (aucun calcul refait) ; date fixe pour des fichiers comparables.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import { buildBackup } from '../features/backup/backup'
import { metresTables, prepareMetres } from '../components/editor/exportMetres'
import { buildBuildingModel } from '../features/building/model'
import { levelAreaTable, withAreaTable } from '../features/building/views/areaTable'
import { levelPlanDrawing, PAPER_TEXT_MM } from '../features/building/views/drawing'
import { planOverlay } from '../features/dimensioning/planOverlay'
import { buildMetresPdf } from '../features/export/metresPdf'
import { buildMetresXlsx } from '../features/export/metresXlsx'
import { buildDrawingPdf } from '../features/export/pdf'
import { PLAN_SCALES, planPdfPlacement, sheetSize, type SheetFormat } from '../features/export/pdfLayout'
import { buildFabricsIfc } from '../features/ifc/exportIfc'
import { clientMetaLabels } from '../features/measurements/clientView'
import type { MetresVersion } from '../features/measurements/tables'
import { building01, house01 } from '../features/scene/migrate/fixtureDocuments'
import { planToScene } from '../features/scene/sceneBinding'
import { fabricsToScene } from '../features/scene/migrate/fromFabrics'
import { settleScene } from '../features/scene/settle'
import { pascalLevelSymbols } from '../features/scene/view/levelPlanSymbols'
import { sceneToFabricsView } from '../features/scene/view/toFabricsView'
import { generatePlan } from '../features/testing/planGenerator'
import { EXECUTION_LABELS } from '../i18n/dimensioningLabels'
import { fr } from '../i18n/fr'
import type { FabricsDocument, Project } from '../types/document'

const NOW = new Date('2026-11-30T00:00:00Z')
const DATE_TEXT = '30/11/2026'
const OUT = 'tmp/review-M24'

/** Feuilles essayées dans l'ordre : la plus petite où le plan tient à 1:50, sinon à 1:100. */
const SHEETS: SheetFormat[] = ['a3', 'a2', 'a1']
const PREFERRED_SCALES = [50, 100]

const PROJECTS: { key: string; name: string; document: () => FabricsDocument }[] = [
  { key: 'HOUSE-01', name: 'HOUSE-01 — maison simple', document: house01 },
  { key: 'IMM-01', name: 'IMM-01 — petit immeuble R+3', document: building01 },
]

async function save(path: string, data: Blob | Uint8Array | string) {
  const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data
  writeFileSync(path, bytes)
}

describe.each(PROJECTS)('dossier de revue $key', ({ key, name, document }) => {
  it('écrit planches, métrés et IFC', async () => {
    const scene = settleScene(fabricsToScene(document()).scene)
    const view = sceneToFabricsView(scene)
    const project: Project = { id: key, name, kind: 'plan', document: view, scene, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }
    const dir = `${OUT}/${key}`
    mkdirSync(dir, { recursive: true })

    // Planches de niveau : comme l'écran Vues (plan Exécution, symboles de Pascal, tableau des surfaces).
    const model = buildBuildingModel(view)
    const building = prepareMetres(project, { scope: 'building', includeFurniture: true, activeLevelId: null }).building
    for (const [index, level] of (view.levels ?? []).entries()) {
      let written = false
      for (const scale of PREFERRED_SCALES) {
        const font = PAPER_TEXT_MM * scale
        const plan = levelPlanDrawing(model, level, font, (f) => planOverlay(view, level.id, 'execution', EXECUTION_LABELS, f), pascalLevelSymbols(scene.nodes, level.id))
        if (!plan) break
        const metres = building.levels.find((entry) => entry.level.id === level.id)?.measurements
        const drawing = metres ? withAreaTable(plan, levelAreaTable(metres, level.name, fr.views.areaTable), font) : plan
        for (const format of SHEETS) {
          const sheet = sheetSize(format, 'landscape')
          const placement = planPdfPlacement({ width: drawing.width, height: drawing.height }, sheet, scale)
          if (!placement.fits) continue
          const blob = await buildDrawingPdf(drawing, sheet, placement.rect, scale, {
            projectName: name,
            subtitle: fr.views.levelPlan(level.name),
            fields: [
              { label: fr.export.cartouche.scaleLabel, value: fr.export.cartouche.scale(scale) },
              { label: fr.export.cartouche.dateLabel, value: DATE_TEXT },
              { label: fr.export.cartouche.sheetLabel, value: format.toUpperCase() },
            ],
            scaleBarUnit: fr.export.cartouche.scaleBarUnit,
          })
          await save(`${dir}/${String(index + 1).padStart(2, '0')}-plan-${level.name}-1-${scale}-${format}.pdf`, blob)
          written = true
          break
        }
        if (written) break
      }
      if (!written) throw new Error(`${key} : le niveau ${level.name} ne tient sur aucune feuille (échelles ${PLAN_SCALES.join(', ')})`)
    }

    // Métrés Client et Exécution (PDF), Exécution en XLSX : mêmes réglages que la fenêtre Exporter.
    for (const version of ['client', 'execution'] as MetresVersion[]) {
      const client = version === 'client'
      const { building: b, furniture, quantities } = prepareMetres(project, { scope: 'building', includeFurniture: !client, activeLevelId: null })
      const tables = metresTables(b, furniture, version, 'building', quantities)
      const meta = client && fr.measurements.csv.meta ? clientMetaLabels(fr.measurements.csv.meta, fr.measurements.client) : fr.measurements.csv.meta
      const title = client ? fr.measurements.client.pdfTitle : fr.measurements.pdf.title
      const pdf = await buildMetresPdf(tables, sheetSize('a4', 'landscape'), {
        title,
        units: `${meta?.units ?? ''} : ${meta?.unitsValue ?? ''}`,
        note: client ? fr.measurements.client.pdfNote : (meta?.noteValue ?? ''),
        continued: fr.measurements.pdf.continued,
        cartouche: {
          projectName: name,
          subtitle: title,
          dateLabel: fr.measurements.pdf.dateLabel,
          date: DATE_TEXT,
          sheetLabel: fr.measurements.pdf.sheetLabel,
          sheet: 'A4',
          pageLabel: fr.measurements.pdf.pageLabel,
        },
      })
      await save(`${dir}/metres-${version}.pdf`, pdf)
      if (!client && meta) {
        const xlsx = buildMetresXlsx(tables, {
          title: meta.title,
          rows: [
            [meta.project, name],
            [meta.date, DATE_TEXT],
            [meta.app, meta.appName],
            [meta.units, meta.unitsValue],
            [meta.note, meta.noteValue],
          ],
        })
        await save(`${dir}/metres-execution.xlsx`, xlsx)
      }
    }

    // IFC4 (exportateur de Pascal et ajouts de Fabrics), à ouvrir dans une visionneuse IFC.
    const { ifc } = buildFabricsIfc(scene, { projectName: name, labels: { levelSlab: fr.export.ifc.levelSlab }, timestamp: NOW })
    await save(`${dir}/${key}.ifc`, ifc)
  }, 300_000)
})

// Essai de fin de jalon (M24) : un grand plan généré, à restaurer depuis l'accueil (« Restaurer une
// sauvegarde ») pour vérifier dans le navigateur que tout reste fluide et que l'export montre sa progression.
it('plan d’essai de 5 000 éléments en sauvegarde .fabrics', async () => {
  const scene = planToScene(generatePlan({ seed: 24, elements: 5000 }))
  const project: Project = { id: 'essai-5000', name: 'Essai 5 000 éléments', kind: 'plan', document: sceneToFabricsView(scene), scene, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }
  mkdirSync(OUT, { recursive: true })
  await save(`${OUT}/essai-5000-elements.fabrics`, await buildBackup({ project, estimate: null, assets: {} }, NOW))
}, 300_000)
