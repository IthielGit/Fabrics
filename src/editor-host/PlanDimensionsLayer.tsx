import { getSceneTheme, useViewer } from '@fabrics/viewer'
import { useMemo } from 'react'
import type { DrawLine } from '../features/building/views/drawing'
import { planOverlay } from '../features/dimensioning/planOverlay'
import { EXECUTION_LABELS } from '../i18n/labels'
import { useEditorStore } from '../stores/editorStore'
import PlanChainHandles from './PlanChainHandles'
import { planLevelIdOfNode } from './planLevel'

/** Hauteur des textes de cote sur le plan à l'écran : celle d'une feuille au 1/50 (2,5 mm imprimés). */
const SCREEN_TEXT_MM = 125

/**
 * Couleur des cotes : celle du thème du plan (`sceneTheme`), pas celle de l'application. Avec
 * l'application en sombre et le plan sur fond blanc, les cotes étaient blanches sur blanc, donc
 * invisibles (correction du 2026-12-13). Mêmes teintes que les mesures de l'éditeur.
 */
const INK = { light: '#171717', dark: '#e2e8f0' } as const

/**
 * Teintes des textes, comme la référence de l'utilisateur (2026-12-13) : repères des ouvertures et
 * hauteurs de baies en brun-rouge, cotes intérieures des pièces en bleu, le reste dans la couleur des cotes.
 */
const TONES = {
  light: { mark: '#a3402a', inner: '#1d4ed8' },
  dark: { mark: '#fdba74', inner: '#93c5fd' },
} as const

const STROKE: Record<NonNullable<DrawLine['weight']>, number> = { heavy: 1.6, cut: 1.2, normal: 1, hair: 0.6 }

/**
 * Cotes automatiques et repères des ouvertures (P01, F01) dessinés sur le plan 2D de l'éditeur
 * (M24 bis U6, A3 et B13) : le même moteur que les feuilles de l'écran Vues, les exports et le DXF,
 * réglé par le sélecteur « Cotation ». Coordonnées en mm du plan, ramenées aux mètres de l'éditeur.
 */
export default function PlanDimensionsLayer({ levelId }: { levelId: string | null }) {
  const mode = useEditorStore((state) => state.dimensioningMode)
  const document = useEditorStore((state) => state.project?.document)
  const planLevelId = useEditorStore((state) => planLevelIdOfNode(state.project, levelId))
  const dark = useViewer((state) => getSceneTheme(state.sceneTheme).appearance === 'dark')

  const overlay = useMemo(() => {
    if (!document || !planLevelId) return null
    return planOverlay(document, planLevelId, mode, EXECUTION_LABELS, SCREEN_TEXT_MM, 'marks')
  }, [document, planLevelId, mode])

  if (!overlay || (overlay.lines.length === 0 && overlay.texts.length === 0)) return null
  return (
    <>
    <g
      color={dark ? INK.dark : INK.light}
      data-fabrics-dimensions=""
      fontFamily="'Liberation Sans', Arial, Helvetica, sans-serif"
      pointerEvents="none"
      transform="scale(0.001)"
    >
      {overlay.lines.map((line, index) => (
        <line
          key={`l${index}`}
          opacity={line.muted ? 0.6 : 1}
          stroke="currentColor"
          strokeDasharray={line.dashed ? '4 3' : undefined}
          strokeWidth={STROKE[line.weight ?? 'normal']}
          vectorEffect="non-scaling-stroke"
          x1={line.x1}
          x2={line.x2}
          y1={line.y1}
          y2={line.y2}
        />
      ))}
      {overlay.texts.map((text, index) => (
        <text
          fill={text.tone ? TONES[dark ? 'dark' : 'light'][text.tone] : 'currentColor'}
          fontSize={text.size}
          fontWeight={text.bold ? 'bold' : undefined}
          key={`t${index}`}
          opacity={text.muted ? 0.6 : 1}
          textAnchor={text.anchor === 'middle' ? 'middle' : undefined}
          transform={text.angle ? `rotate(${text.angle} ${text.x} ${text.y})` : undefined}
          x={text.x}
          y={text.y}
        >
          {text.text}
        </text>
      ))}
    </g>
    {/* C1 : poignées des chaînes Exécution, par-dessus les cotes (elles seules reçoivent le pointeur). */}
    {mode === 'execution' && document && planLevelId && <PlanChainHandles document={document} levelId={planLevelId} />}
    </>
  )
}
