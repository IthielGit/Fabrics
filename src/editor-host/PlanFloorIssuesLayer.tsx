import { useDeferredValue, useMemo } from 'react'
import { floorIssueAreas } from '../features/measurements/floorIssues'
import { computeBuildingMeasurements } from '../features/measurements/measurements'
import { metresWarnings } from '../features/measurements/warnings'
import { useEditorStore } from '../stores/editorStore'
import { planLevelIdOfNode } from './planLevel'

/** Rouge des parties en erreur (le même que les avertissements de l'éditeur). */
const ISSUE_RED = '#dc2626'

/**
 * Parties du sol en erreur, en rouge sur le plan 2D (demande du 2026-12-13) : les sols ne sont plus
 * colorés, seule la surface fautive l'est (manque ou débord d'une pièce, recouvrement de deux pièces,
 * contour qui se croise). Elles viennent des mêmes contrôles que l'onglet Contrôles et suivent leur
 * correction. Visibles quel que soit le réglage « Cotation ». Coordonnées en mm, ramenées aux mètres.
 */
export default function PlanFloorIssuesLayer({ levelId }: { levelId: string | null }) {
  const document = useEditorStore((state) => state.project?.document)
  const planLevelId = useEditorStore((state) => planLevelIdOfNode(state.project, levelId))
  // Recalculé un peu après la frappe, comme la pastille « points à vérifier » (mêmes calculs, en cache).
  const deferred = useDeferredValue(document)

  const paths = useMemo(() => {
    if (!deferred || !planLevelId) return []
    const warnings = metresWarnings(deferred, computeBuildingMeasurements(deferred), planLevelId)
    return floorIssueAreas(warnings, deferred.elements, planLevelId).map((rings) =>
      rings.map((ring) => `M ${ring.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`).join(' '),
    )
  }, [deferred, planLevelId])

  if (paths.length === 0) return null
  return (
    <g data-fabrics-floor-issues="" pointerEvents="none" transform="scale(0.001)">
      {paths.map((d, index) => (
        <path
          d={d}
          fill={ISSUE_RED}
          fillOpacity={0.35}
          fillRule="evenodd"
          key={index}
          stroke={ISSUE_RED}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
}
