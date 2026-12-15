import { defaultI18n } from '@fabrics/core'

/**
 * Pose d'une porte ou d'une fenêtre sur le plan 2D (M24 quater, UX-02) : un clic
 * à côté d'un mur se raccroche au mur le plus proche dans cette tolérance ; plus
 * loin, le clic ne pose rien et un message dit pourquoi.
 */

/** Tolérance minimale, en mètres de plan (50 cm, la valeur historique). */
export const OPENING_WALL_SNAP_MIN_METERS = 0.5

/** Tolérance à l'écran, en pixels : compte quand le plan est très dézoomé. */
export const OPENING_WALL_SNAP_PIXELS = 16

/**
 * Distance (en mètres de plan) en deçà de laquelle le curseur vise un mur.
 * La plus grande des deux : 50 cm, ou 16 pixels à l'échelle d'affichage.
 */
export function openingWallSnapDistance(unitsPerPixel: number): number {
  const screen =
    Number.isFinite(unitsPerPixel) && unitsPerPixel > 0
      ? unitsPerPixel * OPENING_WALL_SNAP_PIXELS
      : 0
  return Math.max(OPENING_WALL_SNAP_MIN_METERS, screen)
}

export type OpeningPlacementKind = 'door' | 'window'

const doorNeedsWallNotice = /* i18n */ {
  id: 'editor.floorplanPanel.placeTheDoorOnAWall',
  message: 'Place the door on a wall',
}

const windowNeedsWallNotice = /* i18n */ {
  id: 'editor.floorplanPanel.placeTheWindowOnAWall',
  message: 'Place the window on a wall',
}

/** Message affiché quand un clic de pose ne vise aucun mur. */
export function openingMissedWallMessage(kind: OpeningPlacementKind): string {
  return defaultI18n._(kind === 'door' ? doorNeedsWallNotice : windowNeedsWallNotice)
}

/** Curseur du plan pendant la pose : interdit hors d'un mur visé. */
export function openingPlacementCursor(onWall: boolean, fallback: string): string {
  return onWall ? fallback : 'not-allowed'
}
