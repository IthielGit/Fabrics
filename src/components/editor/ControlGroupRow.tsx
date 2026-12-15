import { useState } from 'react'
import type { ControlEntry } from '../../features/measurements/controls'
import { withWallsMaterial } from '../../features/scene/sceneEdits'
import type { Translate } from '../../i18n/useT'
import { useGuideStore } from '../../stores/guideStore'
import { editPlanScene, useEditorStore } from '../../stores/editorStore'
import type { WallMaterial } from '../../types/document'
import { controlAdvice, controlText } from './controlText'
import { focusWarning } from './warningActions'

type GroupEntry = Extract<ControlEntry, { type: 'group' }>

/** Matériaux proposés par « Tout corriger… » (ceux d'un mur porteur ou d'une cloison). */
const BULK_MATERIALS: readonly WallMaterial[] = ['brick', 'masonry', 'concrete', 'wood', 'plasterboard']

const BUTTON =
  'rounded border border-border bg-background px-1.5 py-px text-xs font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring'
const GUIDE_BUTTON =
  'rounded border border-primary/60 bg-primary px-1.5 py-px text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring'

/** Référence courte d'un point dans un groupe : le repère du mur, le nom de la pièce, sinon le texte du point. */
function refOf(item: GroupEntry['items'][number], t: Translate): string {
  if (item.warning.kind === 'wallNoMaterial') return item.warning.wallRef || item.warning.wallId
  if (item.warning.kind === 'roomNoName') return item.warning.roomName
  return controlText(item, t)
}

/** Titre d'un groupe : propre aux murs sans matériau et aux pièces sans nom (M24 quater A1), sinon générique. */
function groupTitle(kind: GroupEntry['kind'], count: number, t: Translate): string {
  if (kind === 'wallNoMaterial') return t('controls.groupTitle.wallNoMaterial', { count })
  if (kind === 'roomNoName') return t('controls.groupTitle.roomNoName', { count })
  return t('controls.groupTitle.other', { count })
}

/**
 * Plusieurs points du même genre en une seule entrée repliable (M24 ter B2) : leur nombre, ce qu'il faut
 * faire (dit une fois), la liste des éléments à cliquer pour les voir sur le plan, « Me guider » et, pour
 * les murs sans matériau, « Tout corriger… » : un seul choix de matériau, un aperçu, l'accord de la
 * personne, puis une seule modification (une seule annulation). Rien n'est corrigé sans son accord.
 */
export default function ControlGroupRow({ entry, tone, t }: { entry: GroupEntry; tone: string; t: Translate }) {
  const openGuide = useGuideStore((state) => state.openGuide)
  const setNotice = useEditorStore((state) => state.setNotice)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [material, setMaterial] = useState<WallMaterial>('brick')
  const first = entry.items[0]!
  const count = entry.items.length
  const isWallMaterial = entry.kind === 'wallNoMaterial'
  // Références courtes (repères de murs, noms de pièces) : boutons côte à côte.
  const compact = isWallMaterial || entry.kind === 'roomNoName'
  const refs = entry.items.map((item) => refOf(item, t))

  const applyBulk = () => {
    const wallIds = entry.items.flatMap((item) => (item.warning.kind === 'wallNoMaterial' ? [item.warning.wallId] : []))
    editPlanScene((scene) => withWallsMaterial(scene, wallIds, material))
    setNotice(t('controls.bulk.done', { count, material: t(`materials.walls.${material}`) }), 'success')
    setBulkOpen(false)
  }

  return (
    <li className={`rounded-md border p-2 text-xs ${tone}`}>
      <details>
        <summary className="cursor-pointer font-medium text-foreground">
          {groupTitle(entry.kind, count, t)}
        </summary>
        <p className="mt-1 text-muted-foreground">
          <span className="font-semibold">{t('controls.whatToDo')}</span> {controlAdvice(first, t)}
        </p>
        <ul className={compact ? 'mt-1.5 flex flex-wrap gap-1' : 'mt-1.5 space-y-1'}>
          {entry.items.map((item, i) => (
            <li key={i}>
              <button
                type="button"
                className={compact ? BUTTON : `${BUTTON} text-left`}
                title={t('controls.seeOnPlan')}
                onClick={() => focusWarning(item.warning)}
              >
                {refs[i]}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" className={GUIDE_BUTTON} onClick={() => openGuide({ kind: 'control', item: first })}>
          {t('guide.open')}
        </button>
        {isWallMaterial && !bulkOpen && (
          <button type="button" className={BUTTON} title={t('controls.bulk.hint')} onClick={() => setBulkOpen(true)}>
            {t('controls.bulk.open')}
          </button>
        )}
      </div>
      {isWallMaterial && bulkOpen && (
        <div role="group" aria-label={t('controls.bulk.open')} className="mt-2 space-y-1.5 rounded-md border border-border bg-background/60 p-2">
          <label className="flex items-center gap-2">
            <span className="font-medium text-foreground">{t('materials.wallMaterial')}</span>
            <select
              className="rounded border border-border bg-background px-1 py-0.5 text-xs text-foreground"
              value={material}
              onChange={(event) => setMaterial(event.target.value as WallMaterial)}
            >
              {BULK_MATERIALS.map((value) => (
                <option key={value} value={value}>
                  {t(`materials.walls.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-muted-foreground">
            {t('controls.bulk.preview', { material: t(`materials.walls.${material}`), count, walls: refs.join(', ') })}
          </p>
          <div className="flex gap-1.5">
            <button type="button" className={GUIDE_BUTTON} onClick={applyBulk}>
              {t('controls.bulk.apply', { count })}
            </button>
            <button type="button" className={BUTTON} onClick={() => setBulkOpen(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
