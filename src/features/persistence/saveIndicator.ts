// Témoin d'enregistrement de l'en-tête (M24 quater A3, UX-03) : fonction pure, sans React.
//
// Un seul témoin dit où en sont les modifications. Il ne dépend PAS du canal temps réel
// (collaboration) : une coupure de ce canal n'empêche pas d'enregistrer dans le compte.
// Sources :
//  * `saveStatus` : état de l'enregistrement automatique (`useAutosave`) ;
//  * `pending` : taille réelle de la file d'attente de `ResilientRepository` (un envoi par projet
//    — son dernier état — ou par image, gardé dans IndexedDB tant que le réseau manque) ;
//  * `browserOnline` : `navigator.onLine`.

import type { MessageValues } from '../../i18n/t'

export type SaveIndicatorState = 'saving' | 'saved' | 'synced' | 'offline' | 'resuming' | 'error'

export interface SaveIndicatorInput {
  saveStatus: 'saved' | 'saving' | 'error'
  /** Envois en attente dans la file du compte (0 sans compte). */
  pending: number
  /** `navigator.onLine`. */
  browserOnline: boolean
  /** Une personne est connectée : les projets vont dans son compte. */
  signedIn: boolean
  /** La file vient de se vider après une attente (voir `RESUMED_NOTICE_MS`). */
  justResumed: boolean
}

export interface SaveIndicatorView {
  state: SaveIndicatorState
  tone: 'neutral' | 'ok' | 'warning' | 'error'
  /** Identifiant du texte (sans `fabrics.`) et ses variables. */
  label: { id: string; values?: MessageValues }
  /** Une phrase : où sont gardées les modifications et ce qui se passe si l'onglet est fermé. */
  hintId: string
}

/** Durée d'affichage de « Tout est envoyé » après la reprise. */
export const RESUMED_NOTICE_MS = 4000

/** Tous les textes que le témoin peut demander (vérifiés contre `fr.po` par les tests). */
export const SAVE_INDICATOR_MESSAGE_IDS = [
  'editor.saving',
  'editor.saved',
  'editor.saveError',
  'editor.saveErrorHint',
  'save.offline',
  'save.resuming',
  'save.synced',
  'save.hint.cloud',
  'save.hint.local',
  'save.hint.offline',
  'save.hint.resuming',
] as const

export function describeSaveIndicator(input: SaveIndicatorInput): SaveIndicatorView {
  const pending = Math.max(0, Math.floor(input.pending))
  if (input.saveStatus === 'error') {
    return { state: 'error', tone: 'error', label: { id: 'editor.saveError' }, hintId: 'editor.saveErrorHint' }
  }
  // Réseau coupé (avec un compte) : on le dit, avec le nombre réel d'envois gardés sur l'appareil.
  if (input.signedIn && !input.browserOnline) {
    return { state: 'offline', tone: 'warning', label: { id: 'save.offline', values: { count: pending } }, hintId: 'save.hint.offline' }
  }
  // Réseau présent mais des envois attendent encore : la reprise est en cours (ou réessaie).
  if (pending > 0) {
    return { state: 'resuming', tone: 'warning', label: { id: 'save.resuming', values: { count: pending } }, hintId: 'save.hint.resuming' }
  }
  const savedHint = input.signedIn ? 'save.hint.cloud' : 'save.hint.local'
  if (input.saveStatus === 'saving') return { state: 'saving', tone: 'neutral', label: { id: 'editor.saving' }, hintId: savedHint }
  if (input.justResumed && input.signedIn) {
    return { state: 'synced', tone: 'ok', label: { id: 'save.synced' }, hintId: savedHint }
  }
  return { state: 'saved', tone: 'neutral', label: { id: 'editor.saved' }, hintId: savedHint }
}

/** Vrai quand la file d'attente vient de se vider : c'est le moment d'afficher « Tout est envoyé ». */
export function queueJustEmptied(previousPending: number, pending: number): boolean {
  return previousPending > 0 && pending === 0
}
