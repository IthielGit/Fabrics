import clsx from 'clsx'
import { AlertTriangle, Check, CloudOff, Loader2 } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { describeSaveIndicator, queueJustEmptied, RESUMED_NOTICE_MS } from '../../features/persistence/saveIndicator'
import { t } from '../../i18n/t'
import { useAuthStore } from '../../stores/authStore'
import { useEditorStore } from '../../stores/editorStore'
import { useSaveRecoveryStore } from '../../stores/saveRecoveryStore'
import { useSyncStore } from '../../stores/syncStore'
import { downloadProjectBackup } from './backupActions'

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/** `navigator.onLine`, suivi en direct. */
function useBrowserOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
}

/** Vrai quelques secondes après que la file d'attente s'est vidée (« Tout est envoyé »). */
function useJustResumed(): boolean {
  const [resumedAt, setResumedAt] = useState<number | null>(null)
  useEffect(
    () =>
      useSyncStore.subscribe((state, previous) => {
        if (queueJustEmptied(previous.pending, state.pending)) setResumedAt(Date.now())
        else if (state.pending > 0) setResumedAt(null)
      }),
    [],
  )
  useEffect(() => {
    if (resumedAt === null) return
    const timer = setTimeout(() => setResumedAt(null), RESUMED_NOTICE_MS)
    return () => clearTimeout(timer)
  }, [resumedAt])
  return resumedAt !== null
}

/**
 * Le seul témoin d'enregistrement de l'en-tête (UX-03) : « Enregistré », « Hors ligne · N envois en
 * attente », « Reprise… », « Tout est envoyé ». Il ne dépend pas du canal temps réel (`CollabIndicator`).
 */
export default function SaveIndicator() {
  const status = useEditorStore((state) => state.saveStatus)
  const pending = useSyncStore((state) => state.pending)
  const signedIn = useAuthStore((state) => state.status === 'signedIn')
  const browserOnline = useBrowserOnline()
  const justResumed = useJustResumed()
  const refusal = useSaveRecoveryStore()

  // Refus (droits, données) : la raison, et de quoi ne rien perdre (D24-8).
  if (status === 'error' && refusal.reason && refusal.failed) {
    const failed = refusal.failed
    return (
      <span role="alert" className="flex flex-wrap items-center gap-1.5 text-sm text-red-600">
        <AlertTriangle size={14} aria-hidden="true" />
        <span className="max-w-[22rem] truncate" title={t(`editor.saveRefused.${refusal.reason}`)}>
          {t(`editor.saveRefused.${refusal.reason}`)}
        </span>
        <button type="button" className="rounded border border-current px-1.5 text-xs font-medium" onClick={() => void refusal.retry?.()}>
          {t('editor.saveRefused.retry')}
        </button>
        <button
          type="button"
          className="rounded border border-current px-1.5 text-xs font-medium"
          onClick={() => void downloadProjectBackup(failed, { withEstimate: false }).catch((error: unknown) => console.error('Copie :', error))}
        >
          {t('editor.saveRefused.download')}
        </button>
      </span>
    )
  }

  const view = describeSaveIndicator({ saveStatus: status, pending, browserOnline, signedIn, justResumed })
  return (
    <span
      role="status"
      title={t(view.hintId)}
      className={clsx(
        'flex shrink-0 items-center gap-1.5 text-sm',
        view.tone === 'error' ? 'text-red-600' : view.tone === 'warning' ? 'text-amber-700' : view.tone === 'ok' ? 'text-emerald-700' : 'text-slate-500',
      )}
    >
      {(view.state === 'saving' || view.state === 'resuming') && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {(view.state === 'saved' || view.state === 'synced') && <Check size={14} aria-hidden="true" />}
      {view.state === 'offline' && <CloudOff size={14} aria-hidden="true" />}
      {view.state === 'error' && <AlertTriangle size={14} aria-hidden="true" />}
      <span className="max-sm:sr-only">{t(view.label.id, view.label.values)}</span>
    </span>
  )
}
