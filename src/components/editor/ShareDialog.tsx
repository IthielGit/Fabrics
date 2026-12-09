import { useCallback, useEffect, useState } from 'react'
import {
  createShare,
  deleteShare,
  listShares,
  setShareActive,
  setShareExpiry,
  setSharePassword,
} from '../../features/sharing/sharesApi'
import { dateInputToExpiry, type Share } from '../../features/sharing/shareLogic'
import { t } from '../../i18n/t'
import { Button } from '@fabrics/viewer/primitives'
import Modal from '../ui/Modal'
import InviteSection from './InviteSection'
import ShareItem from './ShareItem'
import { SHARE_INPUT } from './shareStyles'
import { useRunThenReload } from './useRunThenReload'

interface ShareDialogProps {
  projectId: string
  /** Le lien public en lecture seule n'existe que pour un plan ; l'invitation de comptes, pour tout projet. */
  isPlan: boolean
  onClose: () => void
}


/** Fenêtre « Partager » : liens publics en lecture seule d'un plan, et invitation d'autres comptes. */
export default function ShareDialog({ projectId, isPlan, onClose }: ShareDialogProps) {
  const [shares, setShares] = useState<Share[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [password, setPassword] = useState('')
  const [expiry, setExpiry] = useState('')
  const [creating, setCreating] = useState(false)

  // Heure de la dernière lecture : sert à repérer les liens expirés sans lire l'horloge au rendu.
  const [now, setNow] = useState(() => new Date())

  const reload = useCallback(async () => {
    try {
      setShares(await listShares(projectId))
      setNow(new Date())
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    }
  }, [projectId])
  const { run, actionFailed } = useRunThenReload(reload)

  useEffect(() => {
    let cancelled = false
    listShares(projectId)
      .then((list) => {
        if (cancelled) return
        setShares(list)
        setNow(new Date())
        setLoadFailed(false)
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [projectId])


  const handleCreate = async () => {
    setCreating(true)
    await run(async () => {
      await createShare(projectId, { password, expiresAt: dateInputToExpiry(expiry) })
      setPassword('')
      setExpiry('')
    })
    setCreating(false)
  }


  return (
    <Modal title={t('share.title')} onClose={onClose}>
      {isPlan && (
        <>
          <p className="text-sm leading-relaxed text-slate-600">{t('share.intro')}</p>

          <section className="mt-5">
            <h3 className="text-sm font-semibold text-slate-900">{t('share.newLinkTitle')}</h3>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs text-slate-600">
                {t('share.passwordLabel')}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`${SHARE_INPUT} w-44`}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-600">
                {t('share.expiryLabel')}
                <input
                  type="date"
                  value={expiry}
                  onChange={(event) => setExpiry(event.target.value)}
                  className={SHARE_INPUT}
                />
              </label>
              <Button type="button" variant="default" disabled={creating} onClick={() => void handleCreate()}>
                {creating ? t('share.creating') : t('share.create')}
              </Button>
            </div>
          </section>

          {actionFailed && (
            <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {t('share.actionError')}
            </p>
          )}

          <section className="mt-5">
            <h3 className="text-sm font-semibold text-slate-900">{t('share.linksTitle')}</h3>
            {loadFailed && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {t('share.loadError')}
              </p>
            )}
            {!loadFailed && shares === null && <p className="mt-2 text-sm text-slate-500">{t('share.loading')}</p>}
            {shares?.length === 0 && <p className="mt-2 text-sm text-slate-500">{t('share.none')}</p>}
            <ul className="mt-2 flex max-h-80 flex-col gap-3 overflow-y-auto">
              {shares?.map((share) => (
                <ShareItem
                  key={share.id}
                  share={share}
                  now={now}
                  onToggle={() => void run(() => setShareActive(share.id, !share.active))}
                  onRemove={() => void run(() => deleteShare(share.id))}
                  onSetPassword={(value) => run(() => setSharePassword(share.id, value))}
                  onSetExpiry={(value) => run(() => setShareExpiry(share.id, dateInputToExpiry(value)))}
                />
              ))}
            </ul>
          </section>
        </>
      )}

      <InviteSection projectId={projectId} />

      <div className="mt-6 flex justify-end">
        <Button type="button" variant="outline" onClick={onClose}>{t('common.close')}</Button>
      </div>
    </Modal>
  )
}
