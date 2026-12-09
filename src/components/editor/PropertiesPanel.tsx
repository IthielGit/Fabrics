import clsx from 'clsx'
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, type LucideIcon, MousePointerClick } from 'lucide-react'
import { FONT_FAMILIES, buildFontStyle, isBold, isItalic } from '../../features/documents/fonts'
import {
  colorPropsFor,
  getColorProp,
  getNumericProp,
  numericPropsFor,
  setColorProp,
  setNumericProp,
  type ColorProp,
  type NumericProp,
} from '../../features/documents/properties'
import { t } from '../../i18n/t'
import { useEditorStore } from '../../stores/editorStore'
import type { CanvasElement, TextElement } from '../../types/document'
import MultiSelectionFields from './MultiSelectionFields'
import ColorField from '../ui/ColorField'
import NumberField from '../ui/NumberField'
import PageSizeSection from './PageSizeSection'

const ALIGNMENTS: { align: TextElement['align']; icon: LucideIcon; label: string }[] = [
  { align: 'left', icon: AlignLeft, label: t('properties.alignLeft') },
  { align: 'center', icon: AlignCenter, label: t('properties.alignCenter') },
  { align: 'right', icon: AlignRight, label: t('properties.alignRight') },
]

function ToggleButton({
  label,
  pressed,
  icon: Icon,
  onClick,
}: {
  label: string
  pressed: boolean
  icon: LucideIcon
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        'rounded-md border p-1.5',
        pressed
          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
          : 'border-slate-300 text-slate-600 hover:bg-slate-50',
      )}
    >
      <Icon size={16} />
    </button>
  )
}

export default function PropertiesPanel() {
  const project = useEditorStore((state) => state.project)
  const selectedIds = useEditorStore((state) => state.selectedIds)
  const updateElements = useEditorStore((state) => state.updateElements)

  if (!project) return null
  const unit = project.document.unit
  const selected = project.document.elements.filter((el) => selectedIds.includes(el.id))

  const labels: Record<NumericProp, { label: string; suffix: string }> = {
    x: { label: t('properties.x'), suffix: t('properties.unitPx') },
    y: { label: t('properties.y'), suffix: t('properties.unitPx') },
    width: { label: t('properties.width'), suffix: t('properties.unitPx') },
    height: { label: t('properties.height'), suffix: t('properties.unitPx') },
    rotation: { label: t('properties.rotation'), suffix: t('properties.unitDegrees') },
    opacity: { label: t('properties.opacity'), suffix: t('properties.unitPercent') },
    strokeWidth: { label: t('properties.strokeWidth'), suffix: t('properties.unitPx') },
    cornerRadius: { label: t('properties.cornerRadius'), suffix: t('properties.unitPx') },
    fontSize: { label: t('properties.fontSize'), suffix: t('properties.unitPx') },
  }

  const colorLabels: Record<ColorProp, string> = {
    fill: t('properties.fill'),
    stroke: t('properties.stroke'),
  }

  const ids = selected.map((el) => el.id)
  const setNumber = (prop: NumericProp) => (value: number) =>
    updateElements(ids, (el) => setNumericProp(el, prop, value))
  const setColor = (prop: ColorProp) => (color: string) =>
    updateElements(ids, (el) => setColorProp(el, prop, color))
  const updateText = (patch: Partial<Pick<TextElement, 'fontFamily' | 'fontStyle' | 'align'>>) =>
    updateElements(ids, (el) => (el.type === 'text' ? { ...el, ...patch } : el))

  return (
    <section aria-label={t('properties.title')} className="p-4">
      <h2 className="sr-only">{t('properties.title')}</h2>

      {selected.length === 0 && (
        <>
          <p className="mt-3 flex items-start gap-2.5 rounded-lg bg-indigo-50 p-3 text-sm leading-snug text-indigo-950">
            <MousePointerClick size={18} className="mt-0.5 shrink-0 text-indigo-600" aria-hidden="true" />
            {t('properties.empty')}
          </p>
          <PageSizeSection />
        </>
      )}

      {selected.length > 1 && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">{t('properties.multiple', { count: selected.length })}</p>
          <NumberField
            label={labels.opacity.label}
            suffix={labels.opacity.suffix}
            step={5}
            value={commonValue(selected, 'opacity')}
            onCommit={setNumber('opacity')}
          />
          <MultiSelectionFields elements={selected} />
        </div>
      )}

      {selected.length === 1 && renderSingleElementFields(selected[0])}
    </section>
  )

  // Simple fonction (pas un composant) : un composant défini ici serait recréé à chaque rendu
  // et ferait perdre leur saisie en cours aux champs.
  function renderSingleElementFields(element: CanvasElement) {
    return (
      <div className="mt-3 space-y-3">
        {numericPropsFor(element).map((prop) => (
          <NumberField
            key={prop}
            label={labels[prop].label}
            suffix={labels[prop].suffix}
            length={unit === 'mm' && prop !== 'rotation' && prop !== 'opacity'}
            step={prop === 'opacity' ? 5 : 1}
            value={getNumericProp(element, prop)}
            onCommit={setNumber(prop)}
          />
        ))}

        {colorPropsFor(element).map((prop) => (
          <ColorField
            key={prop}
            label={colorLabels[prop]}
            value={getColorProp(element, prop) ?? ''}
            noneLabel={element.type === 'text' ? undefined : t('properties.noColor')}
            onCommit={setColor(prop)}
          />
        ))}

        {element.type === 'text' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="font-family" className="text-sm text-slate-600">
                {t('properties.fontFamily')}
              </label>
              <select
                id="font-family"
                value={element.fontFamily}
                onChange={(event) => updateText({ fontFamily: event.target.value })}
                className="w-36 rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900"
              >
                {FONT_FAMILIES.map((font) => (
                  <option key={font.name} value={font.name}>
                    {font.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1">
              <ToggleButton
                label={t('properties.bold')}
                icon={Bold}
                pressed={isBold(element.fontStyle)}
                onClick={() =>
                  updateText({
                    fontStyle: buildFontStyle(!isBold(element.fontStyle), isItalic(element.fontStyle)),
                  })
                }
              />
              <ToggleButton
                label={t('properties.italic')}
                icon={Italic}
                pressed={isItalic(element.fontStyle)}
                onClick={() =>
                  updateText({
                    fontStyle: buildFontStyle(isBold(element.fontStyle), !isItalic(element.fontStyle)),
                  })
                }
              />
              <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />
              {ALIGNMENTS.map(({ align, icon, label }) => (
                <ToggleButton
                  key={align}
                  label={label}
                  icon={icon}
                  pressed={element.align === align}
                  onClick={() => updateText({ align })}
                />
              ))}
            </div>
          </>
        )}

        {element.type === 'line' && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={element.arrowEnd}
              onChange={(event) =>
                updateElements(ids, (el) =>
                  el.type === 'line' ? { ...el, arrowEnd: event.target.checked } : el,
                )
              }
            />
            {t('properties.arrowEnd')}
          </label>
        )}
      </div>
    )
  }
}

/** Valeur commune à tous les éléments, ou `null` si elle diffère. */
function commonValue(elements: CanvasElement[], prop: NumericProp): number | null {
  const values = elements.map((el) => getNumericProp(el, prop))
  return values.every((v) => v === values[0]) ? values[0] : null
}
