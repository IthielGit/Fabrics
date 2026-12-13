import PlanDimensionsLayer from './PlanDimensionsLayer'
import PlanFloorIssuesLayer from './PlanFloorIssuesLayer'

/**
 * Ce que l'application dessine sur le plan 2D de l'éditeur : les parties du sol en erreur (en
 * dessous), puis les cotes et repères des ouvertures.
 */
export default function PlanHostLayer({ levelId }: { levelId: string | null }) {
  return (
    <>
      <PlanFloorIssuesLayer levelId={levelId} />
      <PlanDimensionsLayer levelId={levelId} />
    </>
  )
}
