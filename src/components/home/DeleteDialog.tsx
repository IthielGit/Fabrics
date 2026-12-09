import { useT } from '../../i18n/useT'
import { Button } from '@fabrics/viewer/primitives'
import Modal from '../ui/Modal'

interface DeleteDialogProps {
  projectName: string
  onConfirm: () => void
  onClose: () => void
}

export default function DeleteDialog({ projectName, onConfirm, onClose }: DeleteDialogProps) {
  const t = useT()
  return (
    <Modal title={t('projects.deleteTitle')} onClose={onClose}>
      <p className="text-sm text-muted-foreground">{t('projects.deleteMessage', { name: projectName })}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
        <Button type="button" variant="destructive" onClick={onConfirm}>
          {t('projects.delete')}
        </Button>
      </div>
    </Modal>
  )
}
