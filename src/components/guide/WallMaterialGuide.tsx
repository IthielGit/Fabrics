import { CheckCircle2, Circle } from 'lucide-react'
import { useState } from 'react'
import type { MetresWarning } from '../../features/measurements/warnings'
import { useT } from '../../i18n/useT'
import { useEditorStore } from '../../stores/editorStore'
import { focusWarning } from '../editor/warningActions'
import { Button } from '@fabrics/viewer/primitives'
import GuideCard, { type GuideStep } from './GuideCard'
import WallPanelSketch from './WallPanelSketch'

type WallWarning = Extract<MetresWarning, { kind: 'wallNoMaterial' }>

/** Compositions de Fabrics (noms français de sa liste « Préréglage ») et le mur qu'elles décrivent. */
const PRESETS = [
  { wall: 'guide.wall.s4.cmuExterior', label: 'Mur extérieur en parpaing 19,4 cm — enduit' },
  { wall: 'guide.wall.s4.cmuInterior', label: 'Mur en parpaing 19,4 cm — doublage plaque de plâtre' },
  { wall: 'guide.wall.s4.brick', label: 'Mur extérieur ossature bois 14 cm — parement brique' },
  { wall: 'guide.wall.s4.drywall', label: 'Cloison ossature bois 8,9 cm — plaque de plâtre deux faces' },
  { wall: 'guide.wall.s4.timber', label: 'Mur extérieur ossature bois 14 cm — bardage à clin' },
] as const

/** Vrai quand le mur a un matériau ou une composition (même test que le contrôle `wallNoMaterial`). */
function useWallHasMaterial(wallId: string): boolean {
  return useEditorStore((state) => {
    const wall = state.project?.document.elements.find((el) => el.id === wallId)
    return wall?.type === 'wall' && Boolean(wall.material || wall.layers?.length)
  })
}

/**
 * Guide « mur sans matériau ni composition » (2026-12-04) : pourquoi, sélectionner le mur, trouver la
 * section Composition, quoi choisir, vérifier. Le dernier pas voit tout seul quand le mur est réglé.
 */
export default function WallMaterialGuide({
  warning,
  step,
  onStep,
  onClose,
}: {
  warning: WallWarning
  step: number
  onStep: (step: number) => void
  onClose: () => void
}) {
  const t = useT()
  const wall = warning.wallRef
  const [selected, setSelected] = useState(false)
  const done = useWallHasMaterial(warning.wallId)

  const status = (
    <p
      role="status"
      className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs ${
        done ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-border bg-muted/40 text-muted-foreground'
      }`}
    >
      {done ? <CheckCircle2 size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
      {done ? t('guide.wall.done', { wall }) : t('guide.wall.notDone', { wall })}
    </p>
  )

  const steps: GuideStep[] = [
    { title: t('guide.wall.s1.title'), content: <p>{t('guide.wall.s1.text')}</p> },
    {
      title: t('guide.wall.s2.title'),
      content: (
        <>
          <p>{t('guide.wall.s2.text', { wall })}</p>
          <Button size="sm" type="button"
            variant="default"
            className="px-3 py-1.5"
            onClick={() => {
              focusWarning(warning)
              setSelected(true)
            }}
          >
            {t('guide.wall.s2.action', { wall })}
          </Button>
          {selected && <p className="text-xs text-muted-foreground">{t('guide.wall.s2.selected')}</p>}
        </>
      ),
    },
    {
      title: t('guide.wall.s3.title'),
      content: (
        <>
          <p>{t('guide.wall.s3.text')}</p>
          <WallPanelSketch />
        </>
      ),
    },
    {
      title: t('guide.wall.s4.title'),
      content: (
        <>
          <p>{t('guide.wall.s4.text')}</p>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="border-b border-border py-1 pr-2 font-medium">{t('guide.wall.s4.colWall')}</th>
                <th className="border-b border-border py-1 font-medium">{t('guide.wall.s4.colPick')}</th>
              </tr>
            </thead>
            <tbody>
              {PRESETS.map((preset) => (
                <tr key={preset.label}>
                  <td className="border-b border-border/60 py-1 pr-2 align-top">{t(preset.wall)}</td>
                  <td className="border-b border-border/60 py-1 align-top font-mono text-[11px] text-foreground">{preset.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">{t('guide.wall.s4.note')}</p>
          {status}
        </>
      ),
    },
    {
      title: t('guide.wall.s5.title'),
      content: (
        <>
          <p>{t('guide.wall.s5.text')}</p>
          {status}
        </>
      ),
    },
  ]

  return <GuideCard title={t('guide.wall.title', { wall })} steps={steps} step={step} onStep={onStep} onClose={onClose} />
}
