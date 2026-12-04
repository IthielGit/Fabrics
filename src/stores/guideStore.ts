import { create } from 'zustand'
import type { MetresWarning } from '../features/measurements/warnings'

/** Guide pas à pas ouvert (2026-12-04) : état d'interface, jamais enregistré. */
export type ActiveGuide =
  | { kind: 'wallMaterial'; warning: Extract<MetresWarning, { kind: 'wallNoMaterial' }> }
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
