import { legacyPlanScene } from '../../features/scene/migrate/legacyPlan'
import { useEffect, useState } from 'react'
import { dropRescueCopy, isRescueNewer, readRescueCopy } from '../../features/persistence/rescue'
import { t } from '../../i18n/t'
import { editPlanScene, useEditorStore } from '../../stores/editorStore'
import type { Project } from '../../types/document'
import { downloadProjectBackup } from './backupActions'

const BUTTON = 'rounded border border-amber-400 bg-white px-2 py-0.5 text-xs font-medium text-amber-900 hover:bg-amber-100'

/**
 * « Reprendre là où vous en étiez ? » (M24, 24.3, D24-8) : seulement si cet appareil garde une copie
 * plus récente que le projet ouvert (enregistrement refusé), jamais à chaque ouverture.
 */
export default function RescueBanner() {
  const opened = useEditorStore((state) => state.project)
  const projectId = opened?.id ?? null
  const [rescue, setRescue] = useState<Project | null>(null)

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    const openedAt = useEditorStore.getState().project
    void readRescueCopy(projectId)
      .then((copy) => {
        if (cancelled || !openedAt) return
        if (isRescueNewer(copy, openedAt)) setRescue(copy)
        else if (copy) void dropRescueCopy(projectId)
      })
      .catch(() => {})
    return () => {
      cancelled = true
      setRescue(null)
    }
  }, [projectId])

  if (!rescue || rescue.id !== projectId) return null
  const close = () => {
    void dropRescueCopy(rescue.id).catch(() => {})
    setRescue(null)
  }
  const resume = () => {
    // Projet Plan : on reprend sa scène, seule source (U5a) ; ancienne copie sans scène : convertie (U6).
    const scene = rescue.scene
    if (rescue.kind === 'plan') editPlanScene(() => scene ?? legacyPlanScene(rescue.document))
    else useEditorStore.getState().replaceDocument(rescue.document)
    useEditorStore.getState().setNotice(t('editor.rescue.resumed'), 'success')
    close()
  }

  return (
    <div role="alertdialog" aria-label={t('editor.rescue.title')} className="mx-auto mt-2 w-fit max-w-xl rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 shadow-lg">
      <p className="font-semibold">{t('editor.rescue.title')}</p>
      <p className="mt-1">{t('editor.rescue.text', { date: new Date(rescue.updatedAt).toLocaleString('fr-FR') })}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={BUTTON} onClick={resume}>
          {t('editor.rescue.resume')}
        </button>
        <button type="button" className={BUTTON} onClick={() => void downloadProjectBackup(rescue, { withEstimate: false }).catch(() => {})}>
          {t('editor.rescue.download')}
        </button>
        <button type="button" className={BUTTON} onClick={close}>
          {t('editor.rescue.ignore')}
        </button>
      </div>
    </div>
  )
}
