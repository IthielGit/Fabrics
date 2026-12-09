import { sharedColor, sharedColorProps } from '../../features/documents/commonValues'
import { setColorProp, type ColorProp } from '../../features/documents/properties'
import { t } from '../../i18n/t'
import { useEditorStore } from '../../stores/editorStore'
import type { CanvasElement } from '../../types/document'
import ColorField from '../ui/ColorField'

/**
 * Réglages communs à plusieurs éléments d'un Visuel sélectionnés : leurs couleurs. Chaque changement
 * s'applique à tous en un seul pas d'historique.
 */
export default function MultiSelectionFields({ elements }: { elements: CanvasElement[] }) {
  const updateElements = useEditorStore((state) => state.updateElements)
  const ids = elements.map((el) => el.id)
  const apply = (change: (el: CanvasElement) => CanvasElement) => updateElements(ids, change)

  const colorLabels: Record<ColorProp, string> = { fill: t('properties.fill'), stroke: t('properties.stroke') }
  // Le texte doit garder une couleur : pas de bouton « Aucun » s'il y en a dans la sélection.
  const allowNoColor = elements.every((el) => el.type !== 'text')

  return (
    <>
      {sharedColorProps(elements).map((prop) => {
        const color = sharedColor(elements, prop)
        return (
          <ColorField
            key={prop}
            label={colorLabels[prop]}
            value={color === 'mixed' || color === undefined ? '' : color}
            mixedLabel={color === 'mixed' ? t('properties.mixedValues') : undefined}
            noneLabel={allowNoColor ? t('properties.noColor') : undefined}
            onCommit={(value) => apply((el) => setColorProp(el, prop, value))}
          />
        )
      })}
    </>
  )
}
