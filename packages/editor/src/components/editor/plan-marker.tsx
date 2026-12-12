// Repère d'un point en cours de tracé sur le plan 2D (découpe de pièce, région de sol) : un halo doux
// sous un cœur plein, en pixels d'écran quelle que soit l'échelle (`upp` = unités du plan par pixel).
const MARKER_GLOW_PX = 10
const MARKER_CORE_PX = 3

export function PlanMarker({ at, color, upp }: { at: readonly [number, number]; color: string; upp: number }) {
  return (
    <>
      <circle cx={at[0]} cy={at[1]} fill={color} fillOpacity={0.25} r={MARKER_GLOW_PX * upp} />
      <circle cx={at[0]} cy={at[1]} fill={color} fillOpacity={0.9} r={MARKER_CORE_PX * upp} />
    </>
  )
}
