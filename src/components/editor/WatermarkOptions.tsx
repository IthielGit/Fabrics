import { useRef, useState } from 'react'
import {
  checkWatermarkFile,
  clampWatermarkOpacity,
  newWatermark,
  WATERMARK_IMAGE_TYPES,
  WATERMARK_OPACITY,
  WATERMARK_SIZE_CHOICES,
  watermarkOf,
} from '../../features/export/watermark'
import { MAX_IMAGE_BYTES } from '../../features/documents/images'
import { useT } from '../../i18n/useT'
import { useEditorStore } from '../../stores/editorStore'
import type { WatermarkSettings } from '../../types/document'
import Choice from '../ui/Choice'
import Group from '../ui/ChoiceGroup'
import { readWatermarkImage } from './watermarkImage'

/**
 * Bloc « Filigrane » des fenêtres d'export PDF (M24 sexies) : choix du logo, activation, taille et
 * opacité. Le réglage est enregistré dans le projet dès qu'il change : il se retrouve dans les autres
 * fenêtres d'export et chez les collaborateurs. Les PDF le lisent dans le projet (`projectWatermark`).
 */
export default function WatermarkOptions({ idPrefix }: { idPrefix: string }) {
  const t = useT()
  const stored = useEditorStore((state) => watermarkOf(state.project?.document))
  const setWatermark = useEditorStore((state) => state.setWatermark)
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // Opacité pendant le glissement du curseur : enregistrée au lâcher (une seule étape d'annulation).
  const [draftOpacity, setDraftOpacity] = useState<number | null>(null)

  const update = (patch: Partial<WatermarkSettings>) => {
    if (stored) setWatermark({ ...stored, ...patch })
  }

  const choose = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const check = checkWatermarkFile(file)
    if (check === 'unsupported') return setError(t('export.watermark.unsupported'))
    if (check === 'too-large') return setError(t('export.watermark.tooLarge', { maxMegabytes: MAX_IMAGE_BYTES / (1024 * 1024) }))
    setLoading(true)
    try {
      const image = await readWatermarkImage(file)
      setWatermark(stored ? { ...stored, image, enabled: true } : newWatermark(image))
    } catch {
      setError(t('export.watermark.unreadable'))
    } finally {
      setLoading(false)
    }
  }

  const commitOpacity = () => {
    if (draftOpacity === null) return
    update({ opacity: clampWatermarkOpacity(draftOpacity) })
    setDraftOpacity(null)
  }
  const opacity = draftOpacity ?? stored?.opacity ?? WATERMARK_OPACITY.default

  return (
    <fieldset className="space-y-2 rounded-md border border-slate-200 p-3">
      <legend className="px-1 text-sm font-medium text-slate-900">{t('export.watermark.title')}</legend>
      <input
        ref={fileInput}
        type="file"
        accept={WATERMARK_IMAGE_TYPES.join(',')}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          void choose(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      {!stored ? (
        <div className="space-y-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => fileInput.current?.click()}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('export.watermark.choose')}
          </button>
          <p className="text-xs text-slate-500">{t('export.watermark.hint')}</p>
        </div>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              id={`${idPrefix}-watermark-enabled`}
              type="checkbox"
              checked={stored.enabled}
              onChange={(event) => update({ enabled: event.target.checked })}
            />
            {t('export.watermark.enabled')}
          </label>
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-24 items-center justify-center rounded border border-slate-200 bg-white p-1">
              <img
                src={stored.image}
                alt={t('export.watermark.preview')}
                className="max-h-full max-w-full object-contain"
                style={{ opacity: stored.enabled ? Math.max(opacity * 3, 0.35) : 0.25 }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => fileInput.current?.click()}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('export.watermark.change')}
              </button>
              <button
                type="button"
                onClick={() => setWatermark(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                {t('export.watermark.remove')}
              </button>
            </div>
          </div>
          {stored.enabled && (
            <>
              <Group label={t('export.watermark.size')}>
                {WATERMARK_SIZE_CHOICES.map((size) => (
                  <Choice key={size} name={`${idPrefix}-watermark-size`} checked={stored.size === size} onSelect={() => update({ size })}>
                    {t(`export.watermark.sizes.${size}`)}
                  </Choice>
                ))}
              </Group>
              <div className="space-y-1">
                <label htmlFor={`${idPrefix}-watermark-opacity`} className="text-sm font-medium text-slate-900">
                  {t('export.watermark.opacity', { percent: Math.round(opacity * 100) })}
                </label>
                <input
                  id={`${idPrefix}-watermark-opacity`}
                  type="range"
                  min={WATERMARK_OPACITY.min}
                  max={WATERMARK_OPACITY.max}
                  step={0.01}
                  value={opacity}
                  onChange={(event) => setDraftOpacity(Number(event.target.value))}
                  onPointerUp={commitOpacity}
                  onKeyUp={commitOpacity}
                  onBlur={commitOpacity}
                  className="w-full accent-indigo-600"
                />
              </div>
            </>
          )}
        </>
      )}
      {loading && <p className="text-xs text-slate-500">{t('export.watermark.loading')}</p>}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  )
}
