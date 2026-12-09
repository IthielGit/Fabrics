import { useState } from 'react'
import { t } from '../../i18n/t'
import { Button } from '@fabrics/viewer/primitives'
import { SHARE_INPUT } from './shareStyles'

interface CopyLinkFieldProps {
  url: string
}

/** Adresse d'un lien (lien public ou invitation) en lecture seule, avec un bouton « Copier ». */
export default function CopyLinkField({ url }: CopyLinkFieldProps) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Presse-papiers refusé : l'adresse reste sélectionnable dans le champ.
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        aria-label={t('share.linkLabel')}
        value={url}
        onFocus={(event) => event.target.select()}
        className={`${SHARE_INPUT} min-w-0 flex-1 bg-slate-50 text-xs`}
      />
      <Button size="sm" type="button" variant="outline" onClick={() => void copy()} className="px-3 py-1.5">
        {copied ? t('share.copied') : t('share.copy')}
      </Button>
    </div>
  )
}
