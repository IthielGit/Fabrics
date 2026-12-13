/**
 * Cotes automatiques (M10 ter lot B) : calculées à partir du plan, jamais enregistrées dans le
 * document. Elles suivent donc toujours le plan. Les cotes tracées à la main restent des éléments.
 */

/** Réglage « Cotation » : aucune cote automatique, version Client ou version Exécution. */
export type DimensioningMode = 'none' | 'client' | 'execution'

/** Une cote calculée : même géométrie qu'une cote tracée à la main (`dimensionGeometry`). */
export interface AutoDimension {
  /** Identifiant stable (dérivé des éléments mesurés), utile comme clé d'affichage. */
  id: string
  /** Deux extrémités mesurées, absolues, en mm. */
  points: [number, number, number, number]
  /** Décalage de la ligne de cote, en mm (côté de la normale gauche si positif). */
  offset: number
  /**
   * Rang de la cote dans sa chaîne (0, 1, 2…). Quand le chiffre ne tient pas entre les traits, les
   * cotes paires et impaires le placent de part et d'autre de la ligne pour qu'ils ne se touchent pas.
   */
  chainIndex?: number
  /**
   * Texte écrit sous la ligne de cote, en face du chiffre : la hauteur d'une baie sous sa largeur dans
   * la chaîne des ouvertures (« 80 » au-dessus, « 210 » en dessous, demande du 2026-12-13).
   */
  note?: string
}

/** Une étiquette calculée : quelques lignes de texte centrées sur un point du plan. */
export interface AutoLabel {
  id: string
  x: number
  y: number
  lines: string[]
  /** Rotation du texte en degrés (sens des cotes, lisible) : repère d'une ouverture écrit le long de son mur. */
  angle?: number
  /** Lignes du titre (nom d'une petite pièce coupé en deux, `fitRoomLabel`) ; 1 par défaut. */
  titleLines?: number
  /** Taille du titre en multiples de la hauteur des cotes (plus petit dans une petite pièce) ; 1,4 par défaut. */
  titleEm?: number
  /**
   * Autres emplacements possibles, par ordre de préférence, si l'étiquette en chevauche une autre
   * (voir `placeLabels`) : l'autre côté du mur pour une ouverture, plus haut ou plus bas pour une pièce.
   */
  alternatives?: { x: number; y: number }[]
  /** Zone où l'étiquette doit rester si possible (l'emprise de sa pièce) ; absente : libre. */
  bounds?: { minX: number; minY: number; maxX: number; maxY: number }
}

export interface AutoAnnotations {
  dimensions: AutoDimension[]
  labels: AutoLabel[]
  /**
   * Zones que les étiquettes évitent en plus des cotes : les murs du niveau (2026-12-13, « Trémie » et
   * les marches d'un escalier écrits sur un mur).
   */
  obstacles?: { minX: number; minY: number; maxX: number; maxY: number }[]
}
