import { useState, type FormEvent } from 'react'
import { Button } from '@fabrics/viewer/primitives'
import { defaultProjectName } from '../../features/documents/projectName'
import { useT } from '../../i18n/useT'
import Modal from '../ui/Modal'
import ProjectNameField from './ProjectNameField'

interface NewPlanDialogProps {
  /** `name` : nom tapé, éventuellement vide (le projet prend alors le nom daté). */
  onCreate: (name: string) => void
  onClose: () => void
}

/** Création d'un nouveau plan en une étape : son nom (facultatif), puis « Créer le plan ». */
export default function NewPlanDialog({ onCreate, onClose }: NewPlanDialogProps) {
  const t = useT()
  const [name, setName] = useState('')
  const [fallbackName] = useState(() => defaultProjectName('plan', new Date()))

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onCreate(name)
  }

  return (
    <Modal title={t('home.newPlan')} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <ProjectNameField value={name} onChange={setName} fallbackName={fallbackName} />
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="default">
            {t('projects.createPlan')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
