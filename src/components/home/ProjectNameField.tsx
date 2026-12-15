import { useT } from '../../i18n/useT'

interface ProjectNameFieldProps {
  value: string
  onChange: (name: string) => void
  /** Nom daté repris si le champ reste vide (« Plan du 16 nov. à 14:32 »). */
  fallbackName: string
}

/**
 * Champ « Nom du projet » d'un nouveau plan ou visuel (M24 quater B7) : vide au départ, avec un
 * exemple ; laissé vide, le projet prend le nom daté indiqué dessous.
 */
export default function ProjectNameField({ value, onChange, fallbackName }: ProjectNameFieldProps) {
  const t = useT()
  return (
    <label className="block text-sm font-medium text-foreground">
      {t('projects.nameLabel')}
      <input
        autoFocus
        value={value}
        maxLength={200}
        placeholder={t('projects.newNamePlaceholder')}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
      />
      <span className="mt-1 block text-xs font-normal text-muted-foreground">
        {t('projects.newNameHint', { name: fallbackName })}
      </span>
    </label>
  )
}
