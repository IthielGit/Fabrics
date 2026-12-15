import clsx from 'clsx'
import { Loader2, Radio, WifiOff } from 'lucide-react'
import { t } from '../../i18n/t'
import { offlineHintId, uniqueUsers } from '../../features/collab/presence'
import { useAuthStore } from '../../stores/authStore'
import { useCollabStore } from '../../stores/collabStore'

/** État de la collaboration temps réel dans l'en-tête (M14) ; rien quand elle n'est pas utilisée. */
export default function CollabIndicator() {
  const status = useCollabStore((state) => state.status)
  const peers = useCollabStore((state) => state.peers)
  const userId = useAuthStore((state) => state.user?.id ?? null)
  if (status === 'off') return null

  const label = t(`realtime.status.${status}`)
  return (
    <span
      role="status"
      title={status === 'offline' ? t(offlineHintId(uniqueUsers(peers, userId).length)) : t(`realtime.hint.${status}`)}
      className={clsx(
        'flex items-center gap-1.5 text-sm',
        // UX-03 : une coupure du direct n'est pas une alerte d'enregistrement (c'est `SaveIndicator` qui le dit).
        status === 'live' ? 'text-emerald-700' : 'text-slate-500',
      )}
    >
      {status === 'connecting' && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {status === 'live' && <Radio size={14} aria-hidden="true" />}
      {status === 'offline' && <WifiOff size={14} aria-hidden="true" />}
      <span className="max-md:sr-only">{label}</span>
    </span>
  )
}
