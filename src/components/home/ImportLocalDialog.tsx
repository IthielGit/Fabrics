import { useState } from 'react'
import { importLocalProjects, type ImportResult } from '../../features/persistence/importLocal'
import { markImportAsked } from '../../features/persistence/importPrompt'
import { localRepository, repository } from '../../features/persistence/repository'
import { t } from '../../i18n/t'
import { Button } from '@fabrics/viewer/primitives'
import Modal from '../ui/Modal'

interface ImportLocalDialogProps {
  userId: string
  count: number
  /** Appelée à la fermeture ; `imported` vrai si des projets ont été ajoutés (la liste est à relire). */
  onClose: (imported: boolean) => void
}

type Step = { type: 'ask' } | { type: 'working'; done: number; total: number } | { type: 'done'; result: ImportResult }

/** Propose de copier dans le compte les projets du navigateur, à la première connexion. */
export default function ImportLocalDialog({ userId, count, onClose }: ImportLocalDialogProps) {
  const [step, setStep] = useState<Step>({ type: 'ask' })

  const handleImport = async () => {
    setStep({ type: 'working', done: 0, total: count })
    const result = await importLocalProjects(localRepository, repository, (done, total) =>
      setStep({ type: 'working', done, total }),
    )
    // Un échec laisse la proposition active pour la prochaine connexion.
    if (result.failed === 0) markImportAsked(userId)
    setStep({ type: 'done', result })
  }

  const handleDecline = () => {
    markImportAsked(userId)
    onClose(false)
  }

  if (step.type === 'working') {
    return (
      <Modal title={t('auth.importLocal.title')} onClose={() => {}}>
        <p role="status" className="text-sm text-muted-foreground">
          {t('auth.importLocal.progress', { done: step.done, total: step.total })}
        </p>
      </Modal>
    )
  }

  if (step.type === 'done') {
    const { imported, skipped, failed } = step.result
    return (
      <Modal title={t('auth.importLocal.resultTitle')} onClose={() => onClose(imported > 0)}>
        <div role="status" className="space-y-1 text-sm text-foreground">
          {imported > 0 && <p>{t('auth.importLocal.imported', { count: imported })}</p>}
          {skipped > 0 && <p>{t('auth.importLocal.skipped', { count: skipped })}</p>}
          {failed > 0 && <p className="text-destructive">{t('auth.importLocal.failed', { count: failed })}</p>}
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="button" variant="default" onClick={() => onClose(imported > 0)}>
            {t('common.close')}
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={t('auth.importLocal.title')} onClose={() => onClose(false)}>
      <p className="text-sm text-muted-foreground">{t('auth.importLocal.message', { count })}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={handleDecline}>{t('auth.importLocal.decline')}</Button>
        <Button type="button" variant="default" onClick={() => void handleImport()}>
          {t('auth.importLocal.importAction')}
        </Button>
      </div>
    </Modal>
  )
}
