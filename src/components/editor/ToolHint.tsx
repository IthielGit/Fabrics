import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { t } from '../../i18n/t'
import { hintsTexts } from '../../i18n/labels'
import { useEditorStore } from '../../stores/editorStore'

/**
 * Consigne de l'outil en cours de l'éditeur Visuel (« Commenter »), en bas de l'écran : une phrase
 * principale, et les astuces dans une liste repliable « Astuces ».
 */
export default function ToolHint() {
  const tool = useEditorStore((state) => state.activeTool)
  const [tipsOpen, setTipsOpen] = useState(false)
  const hint: { readonly main: string; readonly tips: readonly string[] } | null =
    tool === 'comment' ? hintsTexts.comment : null
  if (!hint) return null

  const Chevron = tipsOpen ? ChevronDown : ChevronUp
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex max-w-[70%] -translate-x-1/2 flex-col items-center gap-1">
      {tipsOpen && hint.tips.length > 0 && (
        <ul className="pointer-events-auto rounded-md bg-slate-800/90 px-3 py-1.5 text-xs text-slate-200 shadow">
          {hint.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2 rounded-md bg-slate-800/90 px-3 py-1.5 text-xs text-white shadow">
        <p className="text-center">{hint.main}</p>
        {hint.tips.length > 0 && (
          <button
            type="button"
            aria-expanded={tipsOpen}
            onClick={() => setTipsOpen((open) => !open)}
            className="pointer-events-auto flex shrink-0 items-center gap-1 rounded border border-slate-500 px-1.5 py-0.5 hover:bg-slate-700"
          >
            {tipsOpen ? t('hints.tipsHide') : t('hints.tipsShow')}
            <Chevron size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
