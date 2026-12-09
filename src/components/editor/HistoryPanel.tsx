import { BookmarkPlus, Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { createNamedVersion, renameVersion } from '../../features/versions/versionsApi'
import { groupVersions, relativeDay, versionPath } from '../../features/versions/versionsLogic'
import { t } from '../../i18n/t'
import { formatHistoryDay } from '../../i18n/formatters'
import { useEditorStore } from '../../stores/editorStore'
import { Button } from '@fabrics/viewer/primitives'
import HistorySessionItem from './HistorySessionItem'
import VersionNameInput from './VersionNameInput'
import { useVersions, waitForSaved } from './useVersions'

/**
 * Panneau « Historique » (M15, lot B) : versions du projet par jour et par session, auteurs,
 * versions nommées. Les versions automatiques sont créées par la base à chaque enregistrement.
 */
interface HistoryPanelProps {
  /** Éditeurs et propriétaire : nommer et renommer (faux pour un lecteur). */
  canName?: boolean
  /** Version affichée dans l'aperçu (mise en évidence dans la liste). */
  selectedVersionId?: string
}

export default function HistoryPanel({ canName = true, selectedVersionId }: HistoryPanelProps) {
  const projectId = useEditorStore((state) => state.project?.id)
  const navigate = useNavigate()
  const setNotice = useEditorStore((state) => state.setNotice)
  const { status, versions, people, loadedAt, refresh } = useVersions(projectId)
  const [namedOnly, setNamedOnly] = useState(false)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const days = useMemo(() => groupVersions(versions, { namedOnly }), [versions, namedOnly])
  // Cliquer une version ouvre son aperçu (page en lecture seule, lot C).
  const select = (versionId: string) => {
    if (projectId && versionId !== selectedVersionId) navigate(versionPath(projectId, versionId))
  }

  const create = async (name: string | null) => {
    setCreating(false)
    if (!name || !projectId) return
    setBusy(true)
    try {
      // La version nommée copie l'état enregistré : on attend la fin de l'enregistrement en cours.
      if (!(await waitForSaved())) throw new Error('not saved')
      await createNamedVersion(projectId, name)
      setNotice(t('history.created', { name }), 'success')
      await refresh()
    } catch {
      setNotice(t('history.createError'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const rename = async (versionId: string, name: string | null) => {
    setEditingId(null)
    try {
      await renameVersion(versionId, name)
      await refresh()
    } catch {
      setNotice(t('history.renameError'), 'error')
    }
  }

  const dayLabel = (key: string) => {
    const relative = loadedAt ? relativeDay(key, loadedAt) : null
    return relative ? t(`history.${relative}`) : formatHistoryDay(key)
  }

  return (
    <section aria-label={t('history.title')} className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">{t('history.title')}</h2>
        {canName && (
          <Button size="sm" type="button" variant="outline" onClick={() => setCreating(true)} disabled={busy || creating} className="px-2 py-1 text-xs">
            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <BookmarkPlus size={14} aria-hidden="true" />}
            {t('history.create')}
          </Button>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-600">{canName ? t('history.intro') : t('history.introReader')}</p>

      {creating && (
        <div className="mt-3">
          <VersionNameInput
            label={t('history.nameLabel')}
            placeholder={t('history.namePlaceholder')}
            onSubmit={(name) => void create(name)}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={namedOnly}
          onChange={(event) => setNamedOnly(event.target.checked)}
          className="size-4 accent-indigo-600"
        />
        {t('history.namedOnly')}
      </label>

      {status === 'loading' && (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-slate-600">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          {t('history.loading')}
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="mt-4 text-sm text-slate-700">
          <p>{t('history.loadError')}</p>
          <Button size="sm" type="button" variant="outline" onClick={() => void refresh()} className="mt-2 px-2 py-1 text-xs">
            {t('history.retry')}
          </Button>
        </div>
      )}

      {status === 'ready' && days.length === 0 && (
        <p className="mt-4 text-sm text-slate-600">{namedOnly ? t('history.emptyNamed') : t('history.empty')}</p>
      )}

      {status === 'ready' &&
        days.map((day) => (
          <div key={day.key} className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{dayLabel(day.key)}</h3>
            <ul className="mt-1.5 space-y-1.5">
              {day.sessions.map((session) => (
                <HistorySessionItem
                  key={session.id}
                  session={session}
                  people={people}
                  canName={canName}
                  editingId={editingId}
                  selectedVersionId={selectedVersionId}
                  onSelect={select}
                  onEdit={setEditingId}
                  onRename={(versionId, name) => void rename(versionId, name)}
                />
              ))}
            </ul>
          </div>
        ))}
    </section>
  )
}
