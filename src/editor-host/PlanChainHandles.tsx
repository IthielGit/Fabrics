import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { levelChainHandles, withChainOffset, type ChainHandle } from '../features/dimensioning/levelAnnotations'
import { useT } from '../i18n/useT'
import { useEditorStore } from '../stores/editorStore'
import type { FabricsDocument } from '../types/document'

/** Rayon d'une poignée, mm du plan. */
const HANDLE_RADIUS = 110

interface Drag {
  key: string
  pointerId: number
  start: { x: number; y: number }
  outward: { x: number; y: number }
  /** Déplacement en cours vers l'extérieur, mm. */
  delta: number
}

/** Point du pointeur dans le repère du groupe (mm du plan). */
function localPoint(group: SVGGElement, event: ReactPointerEvent): { x: number; y: number } | null {
  const ctm = group.getScreenCTM()
  const svg = group.ownerSVGElement
  if (!ctm || !svg) return null
  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  const local = point.matrixTransform(ctm.inverse())
  return { x: local.x, y: local.y }
}

/**
 * Poignées des chaînes de cotes Exécution sur le plan 2D (M24 ter C1). Glisser une poignée éloigne ou
 * rapproche sa chaîne de la façade ; le décalage est enregistré avec le plan, par façade et par chaîne,
 * en une seule étape d'annulation, sans couper la génération automatique. Double-clic : position d'origine.
 */
export default function PlanChainHandles({ document, levelId }: { document: FabricsDocument; levelId: string }) {
  const t = useT()
  const updatePlanSettings = useEditorStore((state) => state.updatePlanSettings)
  const handles = useMemo(() => levelChainHandles(document, levelId), [document, levelId])
  const groupRef = useRef<SVGGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const chains = document.plan?.dimensionChains

  const commit = (key: string, delta: number | 'reset') => {
    const next = withChainOffset(chains, key, delta)
    if (JSON.stringify(next) !== JSON.stringify(chains ?? {})) updatePlanSettings({ dimensionChains: next })
  }

  const onPointerDown = (handle: ChainHandle, event: ReactPointerEvent<SVGCircleElement>) => {
    if (event.button !== 0 || !groupRef.current) return
    const start = localPoint(groupRef.current, event)
    if (!start) return
    // La poignée garde le pointeur : ni sélection par cadre ni déplacement de la vue derrière elle.
    event.stopPropagation()
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ key: handle.chain.key, pointerId: event.pointerId, start, outward: handle.outward, delta: 0 })
  }

  const onPointerMove = (event: ReactPointerEvent<SVGCircleElement>) => {
    if (!drag || event.pointerId !== drag.pointerId || !groupRef.current) return
    const at = localPoint(groupRef.current, event)
    if (!at) return
    event.stopPropagation()
    const delta = (at.x - drag.start.x) * drag.outward.x + (at.y - drag.start.y) * drag.outward.y
    setDrag({ ...drag, delta })
  }

  const onPointerUp = (event: ReactPointerEvent<SVGCircleElement>) => {
    if (!drag || event.pointerId !== drag.pointerId) return
    event.stopPropagation()
    if (Math.abs(drag.delta) >= 10) commit(drag.key, drag.delta)
    setDrag(null)
  }

  if (handles.length === 0) return null
  return (
    <g ref={groupRef} data-fabrics-chain-handles="" transform="scale(0.001)">
      {handles.map((handle) => {
        const dragging = drag?.key === handle.chain.key
        const shift = dragging ? drag.delta : 0
        const x = handle.x + handle.outward.x * shift
        const y = handle.y + handle.outward.y * shift
        const horizontalSide = handle.outward.x === 0
        const span = handle.chain.u1 - handle.chain.u0
        return (
          <g key={handle.chain.key}>
            {/* Ligne fantôme : où la chaîne ira au lâcher. */}
            {dragging && (
              <line
                stroke="#4f46e5"
                strokeDasharray="6 4"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                x1={x}
                y1={y}
                x2={horizontalSide ? x + span + 350 : x}
                y2={horizontalSide ? y : y + span + 350}
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={HANDLE_RADIUS}
              fill={dragging ? '#4f46e5' : '#ffffff'}
              stroke="#4f46e5"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              style={{ cursor: horizontalSide ? 'ns-resize' : 'ew-resize', touchAction: 'none' }}
              onPointerDown={(event) => onPointerDown(handle, event)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => setDrag(null)}
              onDoubleClick={(event) => {
                event.stopPropagation()
                commit(handle.chain.key, 'reset')
              }}
            >
              <title>{t('dimensioning.chains.handle', { chain: t(`dimensioning.chains.${handle.chain.kind}`) })}</title>
            </circle>
          </g>
        )
      })}
    </g>
  )
}
