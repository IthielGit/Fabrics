/**
 * Valeurs par défaut partagées par le moteur et l'application (M24 bis, U5c, B7) : une seule copie.
 * Module sans dépendance, lisible par la page d'accueil (`@fabrics/core/defaults`). En m.
 */

/** Hauteur d'un nouveau niveau (sol à sol) : 2,80 m, choix de l'utilisateur du 2026-12-07. */
export const DEFAULT_LEVEL_HEIGHT = 2.8

/**
 * Hauteur lue pour un niveau enregistré sans hauteur (anciens projets, avant que les niveaux la
 * gardent) : leur valeur d'origine, pour qu'ils ne bougent pas.
 */
export const LEGACY_LEVEL_HEIGHT = 2.5

/** Épaisseur d'un mur qui n'en précise pas (m). */
export const DEFAULT_WALL_THICKNESS = 0.1

/** Hauteur d'un mur qui n'en précise pas, dans les anciens projets (m). */
export const DEFAULT_WALL_HEIGHT = 2.5

/** Épaisseur la plus fine qu'on peut donner à un mur en le tirant par sa face (m). */
export const MIN_WALL_THICKNESS = 0.05

/** Épaisseur sous laquelle un mur est dessiné plus épais sur le plan, pour rester visible (m). */
export const FLOORPLAN_MIN_VISIBLE_WALL_THICKNESS = 0.13

/** Épaisseur d'une dalle qui n'en précise pas (m). */
export const DEFAULT_SLAB_THICKNESS = 0.05

/** Épaisseur des murs d'une gaine d'ascenseur qui n'en précise pas (m). */
export const DEFAULT_ELEVATOR_SHAFT_WALL_THICKNESS = 0.09

/**
 * Contrôles du plan, un seul jeu de seuils pour l'onglet Contrôles et les outils de l'IA (M24 bis
 * U5d, B12) : un morceau de sol qu'aucune pièce ne couvre, ou que deux pièces couvrent, est signalé
 * s'il est à la fois au moins aussi large (m)…
 */
export const PLAN_CHECK_MIN_WIDTH = 0.05

/** … et au moins aussi grand (m²). Plus petit : imprécision de tracé, ignorée. */
export const PLAN_CHECK_MIN_AREA = 0.01
