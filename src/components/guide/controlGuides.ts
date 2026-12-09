import type { ControlItem, ExtraControl } from '../../features/measurements/controls'
import type { MetresWarning } from '../../features/measurements/warnings'
import type { MessageId } from '../../i18n/t'
import type { SetupTab } from '../../features/pricing/setupSteps'

/** Genre d'un point de l'onglet « Contrôles » (le mur sans composition a son propre guide). */
export type ControlGuideKind = Exclude<MetresWarning['kind'], 'wallNoMaterial'> | ExtraControl['kind']

export interface ControlGuideContent {
  title: MessageId
  /** Pourquoi c'est un problème (ce que ça fausse). */
  why: MessageId
  /** Ce que le bouton de l'étape 2 montre. */
  where: MessageId
  /** Les clics, dans l'ordre. */
  how: readonly MessageId[]
  /** Onglet de la bibliothèque de prix où le point se règle, s'il se règle là. */
  library?: SetupTab
}

export function controlGuideKind(item: ControlItem): ControlGuideKind {
  if (item.source === 'extra') return item.extra.kind
  // wallNoMaterial a son guide détaillé (`WallMaterialGuide`) ; ce repli ne sert pas en pratique.
  return item.warning.kind === 'wallNoMaterial' ? 'roomNoName' : item.warning.kind
}

const steps = <K extends string>(kind: K, count: number) =>
  Array.from({ length: count }, (_, i) => `guide.c.${kind}.how${i + 1}` as MessageId)

const plain = (kind: ControlGuideKind, howCount: number, library?: SetupTab): ControlGuideContent => ({
  title: `guide.c.${kind}.title` as MessageId,
  why: `guide.c.${kind}.why` as MessageId,
  where: `guide.c.${kind}.where` as MessageId,
  how: steps(kind, howCount),
  ...(library ? { library } : {}),
})

/**
 * Contenu de chaque guide : les textes sont dans `src/locales/fr.po` (`guide.c.<genre>.…`). Le type
 * oblige à écrire un guide pour tout nouveau contrôle ; `controlGuides.test.ts` vérifie que chaque
 * texte existe.
 */
export const controlGuideContent: Record<ControlGuideKind, ControlGuideContent> = {
  coverageGap: plain('coverageGap', 4),
  coverageOverflow: plain('coverageOverflow', 3),
  openingOutside: plain('openingOutside', 3),
  wallInvalidThickness: plain('wallInvalidThickness', 3),
  wallZeroLength: plain('wallZeroLength', 3),
  openingInvalidSize: plain('openingInvalidSize', 3),
  roomSelfIntersecting: plain('roomSelfIntersecting', 3),
  roofInvalid: plain('roofInvalid', 3),
  roomOverlap: plain('roomOverlap', 3),
  voidOverflow: plain('voidOverflow', 3),
  noLevel: plain('noLevel', 3),
  wallZeroHeight: plain('wallZeroHeight', 3),
  openingOverlap: plain('openingOverlap', 3),
  wallGap: plain('wallGap', 3),
  wallOverlap: plain('wallOverlap', 3),
  openingTooTall: plain('openingTooTall', 3),
  suspiciousUnit: plain('suspiciousUnit', 3),
  hiddenRoom: plain('hiddenRoom', 3),
  roomNoName: plain('roomNoName', 3),
  duplicateId: plain('duplicateId', 3),
  dqeUncovered: plain('dqeUncovered', 3, 'rules'),
  dqeNoPrice: plain('dqeNoPrice', 3, 'work'),
  dqeProvisional: plain('dqeProvisional', 2),
  dqeRules: plain('dqeRules', 3, 'rules'),
}
