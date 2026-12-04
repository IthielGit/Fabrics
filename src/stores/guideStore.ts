import { create } from 'zustand'
import type { ControlItem } from '../features/measurements/controls'

/** Guide pas à pas ouvert (2026-12-04) : état d'interface, jamais enregistré. */
export type ActiveGuide =
  /** Un point de l'onglet « Contrôles » (ou des signaux du plan). */
  | { kind: 'control'; item: ControlItem }
  /** Mise en route du DQE : comment le plan devient un devis. */
  | { kind: 'pricing' }

interface GuideState {
  guide: ActiveGuide | null
  step: number
  openGuide: (guide: ActiveGuide) => void
  setStep: (step: number) => void
  closeGuide: () => void
}

export const useGuideStore = create<GuideState>()((set) => ({
  guide: null,
  step: 0,
  openGuide: (guide) => set({ guide, step: 0 }),
  setStep: (step) => set({ step }),
  closeGuide: () => set({ guide: null, step: 0 }),
}))
