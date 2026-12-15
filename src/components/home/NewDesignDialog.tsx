import { useState } from 'react'
import { DESIGN_FORMATS, type DesignFormatId } from '../../features/documents/createProject'
import { defaultProjectName } from '../../features/documents/projectName'
import { useT } from '../../i18n/useT'
import Modal from '../ui/Modal'
import ProjectNameField from './ProjectNameField'

interface NewDesignDialogProps {
  /** `name` : nom tapé, éventuellement vide (le projet prend alors le nom daté). */
  onSelect: (formatId: DesignFormatId, name: string) => void
  onClose: () => void
}

const PREVIEW_BOX = 56 // px : plus grand côté de l'aperçu

/** Nouveau Visuel en une étape : son nom (facultatif), puis le format (affiche, post, flyer, bannière). */
export default function NewDesignDialog({ onSelect, onClose }: NewDesignDialogProps) {
  const t = useT()
  const [name, setName] = useState('')
  const [fallbackName] = useState(() => defaultProjectName('design', new Date()))
  return (
    <Modal title={t('formats.title')} onClose={onClose}>
      <ProjectNameField value={name} onChange={setName} fallbackName={fallbackName} />
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {DESIGN_FORMATS.map((format) => {
          const ratio = PREVIEW_BOX / Math.max(format.width, format.height)
          return (
            <li key={format.id}>
              <button
                type="button"
                onClick={() => onSelect(format.id, name)}
                className="flex h-full w-full flex-col items-center gap-2 rounded-lg border border-border p-3 text-center transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex h-16 items-center justify-center">
                  <span
                    className="block rounded-sm border-2 border-muted-foreground bg-secondary"
                    style={{ width: format.width * ratio, height: format.height * ratio }}
                  />
                </span>
                <span className="text-sm font-medium">{t(`formats.${format.id}` as const)}</span>
                <span className="text-xs text-muted-foreground">
                  {t('formats.size', { width: format.width, height: format.height })}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
