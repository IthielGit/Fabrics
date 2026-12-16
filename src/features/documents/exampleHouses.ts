import { t } from '../../i18n/t'
import type { CanvasElement, Level, OpeningElement, WallElement } from '../../types/document'
import { defaultStairLengths, stairSize } from '../stairs/stairs'
import {
  createDimensionElement,
  createOpeningElement,
  createPlatformElement,
  createRoofElement,
  createRoomElement,
  createSectionElement,
  createStairElement,
  createWallElement,
} from './elements'
import { box, furniture, WC_WINDOW } from './examplePlan'

/**
 * Cinq maisons d'exemple de plain-pied ou à étage, dessinées d'après des photos de maisons
 * modernes (créées pour Fabrics). Tout est en mm. Murs extérieurs de 200 mm (axe à 100 mm du nu),
 * cloisons de 100 mm ; chaque pièce va d'un nu de mur à l'autre.
 *
 * Segments d'un mur fermé : numérotés dans l'ordre de ses points ; `offset` = distance du début du
 * segment au centre de l'ouverture.
 */

export type ExampleHouseId = 'studio' | 'squareHouse' | 'garageHouse' | 'shedHouse' | 'modernHouse'

/** Épaisseurs (mm). */
const OUTER = 200
const PARTITION = 100

/** Couleurs des plateformes : béton clair, lames de bois. */
const CONCRETE = '#cfcac0'
const WOOD_DECK = '#b58a5c'

/** Fenêtre de cuisine : au-dessus du plan de travail. */
const KITCHEN_WINDOW = { width: 1200, height: 1000, sillHeight: 1100 } as const

type OpeningSize = Partial<Pick<OpeningElement, 'width' | 'height' | 'sillHeight' | 'style'>>

/** Outils d'un niveau : murs (avec matériau) et ouvertures numérotées par type. */
function levelKit(wallHeight: number) {
  const counts = { door: 0, window: 0, bay: 0 }
  const outer = (points: number[]): WallElement => ({
    ...createWallElement(t('exampleHouses.outerWall'), points, OUTER, wallHeight),
    material: 'masonry',
    loadBearing: true,
  })
  const partition = (points: number[], thickness: number = PARTITION): WallElement => ({
    ...createWallElement(t('exampleHouses.partition'), points, thickness, wallHeight),
    material: thickness > PARTITION ? 'masonry' : 'brick',
    loadBearing: thickness > PARTITION,
  })
  const opening = (
    kind: OpeningElement['kind'],
    wall: WallElement,
    segmentIndex: number,
    offset: number,
    size: OpeningSize = {},
  ): OpeningElement => {
    counts[kind] += 1
    return {
      ...createOpeningElement(kind, `${t(`elements.${kind}`)} ${counts[kind]}`, { wallId: wall.id, segmentIndex, offset, side: 'left' }),
      ...size,
    }
  }
  return { outer, partition, opening }
}

/** Contour fermé d'un mur à partir des sommets (le premier point est répété à la fin). */
const closed = (points: number[]) => [...points, points[0], points[1]]

const room = (key: string, points: number[]) => createRoomElement(t(`exampleHouses.rooms.${key}`), points)
const platform = (key: string, points: number[], elevation: number, fill: string) => ({
  ...createPlatformElement(t(`exampleHouses.rooms.${key}`), points, elevation),
  fill,
})
const onLevel = (level: Level, elements: CanvasElement[]) => elements.map((el) => ({ ...el, levelId: level.id }))

/** Cotes hors tout (largeur en haut, profondeur à gauche) d'une emprise rectangulaire. */
function overallDimensions(x1: number, y1: number, x2: number, y2: number) {
  return [
    createDimensionElement(t('exampleHouses.overallWidth'), [x1, y1, x2, y1], -900),
    createDimensionElement(t('exampleHouses.overallDepth'), [x1, y1, x1, y2], 900),
  ]
}

export interface ExampleHouseInput {
  levels: readonly Level[]
  /** Hauteur des murs d'un niveau surmonté d'un autre (sous sa dalle) ; le dernier niveau monte jusqu'au toit. */
  wallHeight: number
}

/**
 * Studio minimaliste de 400 × 600 cm hors tout : chambre et salle d'eau au fond, pièce de vie avec
 * coin repas et kitchenette, terrasse couverte devant l'entrée. Toit plat.
 */
function studio({ levels: [ground] }: ExampleHouseInput): CanvasElement[] {
  // Un seul niveau sous le toit : les murs montent jusqu'au toit, posé en haut du niveau.
  const { outer, partition, opening } = levelKit(ground.height)
  // Axes : x de 4100 à 7900, y de 4100 à 9900. Nus intérieurs : x 4200 à 7800, y 4200 à 9800.
  const walls = outer(closed([4100, 4100, 7900, 4100, 7900, 9900, 4100, 9900]))
  const back = partition([4100, 6450, 7900, 6450]) // sépare la chambre et la salle d'eau du séjour
  const bath = partition([5400, 4100, 5400, 6450])
  const elements: CanvasElement[] = [
    walls,
    back,
    bath,
    room('showerRoom', box(4200, 4200, 5350, 6400)),
    room('bedroom', box(5450, 4200, 7800, 6400)),
    room('livingKitchen', box(4200, 6500, 7800, 9800)),
    platform('coveredTerrace', box(4000, 10000, 8000, 11500), 150, CONCRETE),
    opening('door', back, 0, 700, { width: 700 }),
    opening('door', back, 0, 3100, { width: 800 }),
    opening('door', walls, 2, 800), // entrée, sur la terrasse
    opening('window', walls, 2, 2900, { width: 1400 }),
    opening('window', walls, 1, 1200, { width: 1000 }),
    opening('window', walls, 1, 3400, KITCHEN_WINDOW),
    opening('window', walls, 3, 5250, WC_WINDOW),
    ...furniture(
      [
        // Salle d'eau
        ['shower-square', 4775, 4650, 900, 900],
        ['wc', 4550, 5500, 400, 700, 270],
        ['washbasin-small', 5200, 5600, 400, 300, 90],
        // Chambre
        ['bed-double', 6625, 5150, 1400, 1900],
        ['nightstand', 5675, 4400, 450, 400],
        // Kitchenette et coin repas
        ['kitchen-linear', 7475, 7500, 1800, 650, 90],
        ['fridge-freezer', 7475, 8750, 600, 650, 90],
        ['table-round-4', 5000, 7450, 900, 900],
        ['chair', 5000, 6800, 450, 500],
        ['chair', 5000, 8100, 450, 500, 180],
        // Salon
        ['sofa-2', 4650, 9000, 1600, 900, 270],
        ['coffee-table', 5550, 9000, 1100, 600, 90],
        ['plant-pot', 7550, 9550, 400, 400],
        // Terrasse couverte
        ['planter-box', 4900, 10300, 1500, 500],
        ['chair-garden', 7600, 10500, 550, 600, 270],
        ['chair-garden', 7600, 11100, 550, 600, 270],
      ],
      new Map(),
    ),
    // Toit plat qui couvre aussi la terrasse (auvent en béton).
    { ...createRoofElement(t('exampleHouses.roof'), box(4000, 4000, 8000, 11500), 'flat'), covering: 'flat' },
    ...overallDimensions(4000, 4000, 8000, 10000),
  ]
  return onLevel(ground, elements)
}

/**
 * Petite maison de 900 × 800 cm : chambre, salle d'eau et WC au fond, séjour-cuisine en L ouvert sur
 * la terrasse par deux baies. Toit plat.
 */
function squareHouse({ levels: [ground] }: ExampleHouseInput): CanvasElement[] {
  // Un seul niveau sous le toit : les murs montent jusqu'au toit, posé en haut du niveau.
  const { outer, partition, opening } = levelKit(ground.height)
  // Axes : x de 4100 à 12900, y de 4100 à 11900.
  const walls = outer(closed([4100, 4100, 12900, 4100, 12900, 11900, 4100, 11900]))
  const bedroom = partition([8050, 4100, 8050, 8050, 4100, 8050]) // en L : segment 0 vertical, 1 horizontal
  const wet = partition([8050, 6650, 12900, 6650])
  const wc = partition([11150, 4100, 11150, 6650])
  const elements: CanvasElement[] = [
    walls,
    bedroom,
    wet,
    wc,
    room('bedroom', box(4200, 4200, 8000, 8000)),
    room('showerRoom', box(8100, 4200, 11100, 6600)),
    room('wc', box(11200, 4200, 12800, 6600)),
    room('livingKitchen', [8100, 6700, 12800, 6700, 12800, 11800, 4200, 11800, 4200, 8100, 8100, 8100]),
    platform('terrace', box(4000, 12000, 13000, 13800), 150, CONCRETE),
    opening('door', bedroom, 1, 650, { width: 800 }),
    opening('door', wet, 0, 950, { width: 800 }),
    opening('door', wet, 0, 3950, { width: 700 }),
    opening('bay', walls, 2, 6800, { width: 1800 }),
    opening('bay', walls, 2, 2300, { width: 1800 }),
    opening('window', walls, 3, 5800),
    opening('window', walls, 3, 1900),
    opening('window', walls, 1, 4100, KITCHEN_WINDOW),
    opening('window', walls, 0, 5500, WC_WINDOW),
    opening('window', walls, 0, 7900, WC_WINDOW),
    ...furniture(
      [
        // Chambre
        ['bed-double', 6100, 5150, 1400, 1900],
        ['nightstand', 4925, 4400, 450, 400],
        ['nightstand', 7275, 4400, 450, 400],
        ['wardrobe-2', 4500, 7300, 1000, 600, 270],
        // Salle d'eau et WC
        ['shower-rect', 8700, 4600, 1200, 800],
        ['washbasin', 10200, 4425, 600, 450],
        ['wc', 12000, 4550, 400, 700],
        ['washbasin-small', 12650, 5800, 400, 300, 90],
        // Cuisine et repas
        ['kitchen-linear', 12475, 8400, 2400, 650, 90],
        ['fridge-freezer', 12475, 9950, 600, 650, 90],
        ['table-rect-4', 10300, 8400, 1200, 800],
        ['chair', 10000, 7850, 450, 500],
        ['chair', 10600, 7850, 450, 500],
        ['chair', 10000, 8950, 450, 500, 180],
        ['chair', 10600, 8950, 450, 500, 180],
        // Salon
        ['rug-rect', 5700, 9900, 1600, 2300],
        ['tv-unit', 4425, 9900, 1600, 450, 270],
        ['sofa-3', 7000, 9900, 2100, 900, 90],
        ['coffee-table', 5700, 9900, 1100, 600, 90],
        ['armchair', 5700, 8600, 850, 850],
        // Terrasse
        ['plant-pot', 4400, 12400, 400, 400],
        ['plant-pot', 12600, 12400, 400, 400],
      ],
      new Map(),
    ),
    { ...createRoofElement(t('exampleHouses.roof'), box(4000, 4000, 13000, 13800), 'flat'), covering: 'flat' },
    ...overallDimensions(4000, 4000, 13000, 12000),
  ]
  return onLevel(ground, elements)
}

/**
 * Maison de plain-pied de 1120 × 1120 cm : trois chambres (dont une avec salle d'eau), salle de
 * bains, grand séjour-cuisine traversant et garage intégré qui avance sur le jardin. Toit plat.
 */
function garageHouse({ levels: [ground] }: ExampleHouseInput): CanvasElement[] {
  // Un seul niveau sous le toit : les murs montent jusqu'au toit, posé en haut du niveau.
  const { outer, partition, opening } = levelKit(ground.height)
  // Segments : 0 nord, 1 est, 2 façade du garage, 3 flanc ouest du garage, 4 façade sud, 5 ouest.
  const walls = outer(closed([4100, 4100, 15100, 4100, 15100, 15100, 11650, 15100, 11650, 12500, 4100, 12500]))
  const left = partition([7550, 4100, 7550, 12500])
  const bath = partition([4100, 7250, 7550, 7250])
  const bed3 = partition([4100, 9350, 7550, 9350])
  // Mur du garage, de 200 mm comme le mur extérieur qu'il prolonge.
  const garage = partition([11650, 4100, 11650, 12500], OUTER)
  const ensuite = partition([11650, 7450, 15100, 7450])
  const garageBack = partition([11650, 9050, 15100, 9050])
  const elements: CanvasElement[] = [
    walls,
    left,
    bath,
    bed3,
    garage,
    ensuite,
    garageBack,
    room('bedroom2', box(4200, 4200, 7500, 7200)),
    room('bathroom', box(4200, 7300, 7500, 9300)),
    room('bedroom3', box(4200, 9400, 7500, 12400)),
    room('livingKitchen', box(7600, 4200, 11550, 12400)),
    room('bedroom1', box(11750, 4200, 15000, 7400)),
    room('showerRoom', box(11750, 7500, 15000, 9000)),
    room('garage', box(11750, 9100, 15000, 15000)),
    platform('porch', box(7000, 12600, 11550, 13800), 150, CONCRETE),
    // Portes intérieures
    opening('door', left, 0, 2500, { width: 800 }),
    opening('door', left, 0, 4200, { width: 700 }),
    opening('door', left, 0, 5900, { width: 800 }),
    opening('door', garage, 0, 2700, { width: 800 }),
    opening('door', ensuite, 0, 650, { width: 700 }),
    opening('door', garage, 0, 5600),
    // Entrée, porte du garage
    opening('door', walls, 4, 3350, { width: 1000 }),
    opening('door', walls, 2, 1725, { width: 2500, height: 2200, style: 'garageSectional' }),
    // Fenêtres
    opening('window', walls, 0, 1750),
    opening('window', walls, 0, 5500, KITCHEN_WINDOW),
    opening('window', walls, 0, 9275),
    opening('window', walls, 1, 4150, WC_WINDOW),
    opening('window', walls, 1, 7900, { width: 1000 }),
    opening('window', walls, 4, 1350),
    opening('window', walls, 4, 5800),
    opening('window', walls, 5, 4200, WC_WINDOW),
    ...furniture(
      [
        // Chambre 2
        ['bed-double', 5150, 5700, 1400, 1900, 270],
        ['nightstand', 4400, 4700, 450, 400, 270],
        ['nightstand', 4400, 6700, 450, 400, 270],
        ['wardrobe-2', 6900, 4500, 1000, 600],
        // Salle de bains
        ['bathtub', 5050, 8950, 1700, 700],
        ['wc', 6200, 7650, 400, 700],
        ['washbasin', 5000, 7525, 600, 450],
        // Chambre 3
        ['bed-single', 5200, 10200, 900, 2000, 270],
        ['desk', 5850, 12050, 1400, 700, 180],
        ['office-chair', 5850, 11300, 600, 600],
        ['wardrobe-2', 7200, 11600, 1000, 600, 90],
        // Séjour-cuisine : cuisine au nord, salon au centre, repas au sud.
        ['kitchen-linear', 9575, 4525, 3000, 650],
        ['kitchen-island', 9575, 6000, 1800, 900],
        ['stool-bar', 9075, 6750, 400, 400],
        ['stool-bar', 10075, 6750, 400, 400],
        ['tv-unit', 11325, 8400, 1600, 450, 90],
        ['sofa-3', 9000, 8400, 2100, 900, 270],
        ['coffee-table', 10100, 8400, 1100, 600, 90],
        ['table-rect-4', 10500, 11300, 1200, 800, 90],
        ['chair', 9850, 11000, 450, 500, 270],
        ['chair', 9850, 11600, 450, 500, 270],
        ['chair', 11150, 11000, 450, 500, 90],
        ['chair', 11150, 11600, 450, 500, 90],
        ['coat-stand', 7850, 11000, 400, 400],
        // Chambre 1 et sa salle d'eau
        ['bed-queen', 14000, 5800, 1600, 2000, 90],
        ['nightstand', 14800, 4750, 450, 400, 90],
        ['nightstand', 14800, 6850, 450, 400, 90],
        ['wardrobe-sliding', 12075, 5300, 2000, 650, 270],
        ['shower-rect', 14400, 8600, 1200, 800],
        ['wc', 13200, 7850, 400, 700],
        ['washbasin', 14200, 7725, 600, 450],
        // Garage
        ['car', 13375, 12300, 1800, 4500],
        ['garage-rack', 14750, 10000, 1200, 500, 90],
        // Porche
        ['plant-pot', 7300, 12900, 400, 400],
      ],
      new Map(),
    ),
    // Deux toits plats rectangulaires (la 3D ne construit que des toits rectangulaires) : la maison,
    // puis l'avancée du garage.
    { ...createRoofElement(t('exampleHouses.roof'), box(4000, 4000, 15200, 12600), 'flat'), covering: 'flat' },
    { ...createRoofElement(t('exampleHouses.roof'), box(11550, 12600, 15200, 15200), 'flat'), covering: 'flat' },
    ...overallDimensions(4000, 4000, 15200, 12600),
  ]
  return onLevel(ground, elements)
}

/**
 * Maison de 600 × 800 cm et son porche couvert de 300 × 800 cm, sous un toit à un pan en tôle :
 * séjour-cuisine traversant, deux chambres et une salle d'eau.
 */
function shedHouse({ levels: [ground] }: ExampleHouseInput): CanvasElement[] {
  // Un seul niveau sous le toit : les murs montent jusqu'au toit, posé en haut du niveau.
  const { outer, partition, opening } = levelKit(ground.height)
  // Axes : x de 7100 à 12900, y de 4100 à 11900. Segments : 0 nord, 1 est, 2 sud, 3 ouest (porche).
  const walls = outer(closed([7100, 4100, 12900, 4100, 12900, 11900, 7100, 11900]))
  const middle = partition([10050, 4100, 10050, 11900])
  const bed1 = partition([10050, 7050, 12900, 7050])
  const bed2 = partition([10050, 9050, 12900, 9050])
  const roof = {
    ...createRoofElement(t('exampleHouses.roof'), box(4000, 4000, 13000, 12000), 'shed'),
    pitch: 10,
    overhang: 300,
    ridgeEdge: 3, // côté haut à l'ouest, au-dessus du porche
    covering: 'steel' as const,
  }
  const elements: CanvasElement[] = [
    walls,
    middle,
    bed1,
    bed2,
    room('livingKitchen', box(7200, 4200, 10000, 11800)),
    room('bedroom1', box(10100, 4200, 12800, 7000)),
    room('showerRoom', box(10100, 7100, 12800, 9000)),
    room('bedroom2', box(10100, 9100, 12800, 11800)),
    platform('porch', box(4000, 4000, 7000, 12000), 450, WOOD_DECK),
    opening('door', middle, 0, 2400, { width: 800 }),
    opening('door', middle, 0, 3950, { width: 700 }),
    opening('door', middle, 0, 5500, { width: 800 }),
    opening('door', walls, 3, 6700), // entrée depuis le porche
    opening('bay', walls, 3, 2100, { style: 'bay-sliding' }),
    opening('window', walls, 0, 1500, KITCHEN_WINDOW),
    opening('window', walls, 0, 4350),
    opening('window', walls, 1, 3950, WC_WINDOW),
    opening('window', walls, 2, 1450),
    ...furniture(
      [
        // Séjour-cuisine
        ['kitchen-linear', 8600, 4525, 2400, 650],
        ['table-rect-4', 8600, 6100, 1200, 800],
        ['chair', 8300, 5550, 450, 500],
        ['chair', 8900, 5550, 450, 500],
        ['chair', 8300, 6650, 450, 500, 180],
        ['chair', 8900, 6650, 450, 500, 180],
        ['sofa-3', 8600, 8600, 2100, 900],
        ['rug-rect', 8600, 10000, 1600, 2300, 90],
        ['coffee-table', 8600, 9900, 1100, 600],
        ['tv-unit', 8600, 11575, 1600, 450, 180],
        ['plant-pot', 7450, 11550, 400, 400],
        // Chambre 1
        ['bed-double', 11850, 5600, 1400, 1900, 90],
        ['nightstand', 12600, 4650, 450, 400, 90],
        ['nightstand', 12600, 6550, 450, 400, 90],
        ['wardrobe-2', 10400, 5000, 1000, 600, 270],
        // Salle d'eau
        ['shower-rect', 12200, 7500, 1200, 800],
        ['wc', 11000, 7450, 400, 700],
        ['washbasin', 11700, 8775, 600, 450, 180],
        // Chambre 2
        ['bed-double', 11850, 10500, 1400, 1900, 90],
        ['nightstand', 12600, 9550, 450, 400, 90],
        ['nightstand', 12600, 11450, 450, 400, 90],
        ['wardrobe-2', 10400, 11100, 1000, 600, 270],
        // Porche : table ronde et quatre chaises
        ['table-round-4', 5500, 5500, 1000, 1000],
        ['chair-garden', 5500, 4700, 550, 600],
        ['chair-garden', 5500, 6300, 550, 600, 180],
        ['chair-garden', 4700, 5500, 550, 600, 270],
        ['chair-garden', 6300, 5500, 550, 600, 90],
        ['plant-pot', 4400, 11600, 400, 400],
      ],
      new Map(),
    ),
    roof,
    ...overallDimensions(4000, 4000, 13000, 12000),
  ]
  return onLevel(ground, elements)
}

/**
 * Maison moderne R+1 de 1200 × 900 cm : au rez-de-chaussée, entrée avec escalier, chambre d'amis,
 * bureau, WC, salle d'eau et grand séjour-cuisine ; à l'étage, deux chambres, salle de bains, palier
 * et suite parentale ouverte sur un balcon en retrait. Toits plats.
 */
function modernHouse({ levels: [ground, upper], wallHeight }: ExampleHouseInput): CanvasElement[] {
  const names = new Map<string, number>()

  // --- Rez-de-chaussée : segments 0 nord, 1 est, 2 sud, 3 ouest -----------------------------
  const g = levelKit(wallHeight)
  const walls0 = g.outer(closed([4100, 4100, 15900, 4100, 15900, 12900, 4100, 12900]))
  const west0 = g.partition([8450, 4100, 8450, 12900])
  const guest0 = g.partition([4100, 8050, 8450, 8050])
  const living0 = g.partition([11550, 4100, 11550, 12900])
  const wet0 = g.partition([8450, 6050, 11550, 6050])
  const wc0 = g.partition([10050, 4100, 10050, 6050])

  // Escalier droit dans l'entrée, contre le séjour ; sa trémie tombe dans le palier de l'étage.
  const draft = createStairElement(t('exampleHouses.stair'), 'straight', 0, 0, defaultStairLengths('straight', upper.elevation - ground.elevation))
  const stair = { ...draft, x: 10350, y: 7100 + 2 * draft.voidMargin }
  const stairBottom = stair.y + stairSize(draft).height

  const ground0: CanvasElement[] = [
    walls0,
    west0,
    guest0,
    living0,
    wet0,
    wc0,
    room('guestRoom', box(4200, 4200, 8400, 8000)),
    room('office', box(4200, 8100, 8400, 12800)),
    room('wc', box(8500, 4200, 10000, 6000)),
    room('showerRoom', box(10100, 4200, 11500, 6000)),
    room('entrance', box(8500, 6100, 11500, 12800)),
    room('livingKitchen', box(11600, 4200, 15800, 12800)),
    platform('terrace', box(8500, 13000, 16000, 14400), 150, WOOD_DECK),
    g.opening('door', wet0, 0, 800, { width: 700 }),
    g.opening('door', wet0, 0, 2350, { width: 700 }),
    g.opening('door', west0, 0, 3200, { width: 800 }),
    g.opening('door', west0, 0, 4900, { width: 800 }),
    g.opening('door', living0, 0, 2600),
    g.opening('door', walls0, 2, 6600, { width: 1000 }), // entrée
    g.opening('bay', walls0, 2, 2200, { width: 3000, style: 'bay-sliding' }),
    g.opening('bay', walls0, 1, 5400, { style: 'bay-sliding' }),
    g.opening('window', walls0, 0, 9600, { ...KITCHEN_WINDOW, width: 1600 }),
    g.opening('window', walls0, 0, 2200),
    g.opening('window', walls0, 0, 5150, WC_WINDOW),
    g.opening('window', walls0, 0, 6700, WC_WINDOW),
    // Bureau : deux fenêtres hautes et étroites en façade.
    g.opening('window', walls0, 2, 10600, { width: 600, height: 2100, sillHeight: 100 }),
    g.opening('window', walls0, 2, 8600, { width: 600, height: 2100, sillHeight: 100 }),
    stair,
    ...furniture(
      [
        // Chambre d'amis
        ['bed-double', 5150, 6100, 1400, 1900, 270],
        ['nightstand', 4400, 5000, 450, 400, 270],
        ['nightstand', 4400, 7200, 450, 400, 270],
        ['wardrobe-2', 8100, 5000, 1000, 600, 90],
        // Bureau
        ['desk-executive', 6300, 9200, 1800, 900],
        ['office-chair', 6300, 9950, 600, 600, 180],
        ['bookcase', 4350, 9600, 1200, 300, 270],
        ['sofa-2', 4650, 11800, 1600, 900, 270],
        // WC et salle d'eau
        ['wc', 9250, 4550, 400, 700],
        ['washbasin-small', 9850, 5300, 400, 300, 90],
        ['shower-square', 11050, 4650, 900, 900],
        ['washbasin', 10325, 5500, 600, 450, 270],
        // Entrée
        ['console', 8650, 11000, 1000, 300, 270],
        ['plant-pot', 11200, 12500, 400, 400],
        // Séjour-cuisine
        ['kitchen-linear', 13700, 4525, 3600, 650],
        ['kitchen-island', 13700, 6100, 2400, 1000],
        ['stool-bar', 13000, 6900, 400, 400],
        ['stool-bar', 13700, 6900, 400, 400],
        ['stool-bar', 14400, 6900, 400, 400],
        ['table-rect-6', 13700, 8300, 1800, 900],
        ['chair', 13100, 7700, 450, 500],
        ['chair', 14300, 7700, 450, 500],
        ['chair', 13100, 8900, 450, 500, 180],
        ['chair', 14300, 8900, 450, 500, 180],
        ['chair', 12450, 8300, 450, 500, 270],
        ['chair', 14950, 8300, 450, 500, 90],
        ['rug-rect', 13000, 10800, 1600, 2300],
        ['tv-unit', 11825, 10800, 1600, 450, 270],
        ['coffee-table', 12900, 10800, 1100, 600, 90],
        ['sofa-3', 14100, 10800, 2100, 900, 90],
        // Terrasse
        ['planter-box', 15000, 14000, 1500, 500],
      ],
      names,
    ),
    ...overallDimensions(4000, 4000, 16000, 13000),
  ]

  // --- Étage : balcon en retrait au sud-est. Segments 0 nord, 1 est, 2 fond du balcon, 3 flanc du
  // balcon, 4 sud, 5 ouest. ---------------------------------------------------------------------
  // Dernier niveau : murs jusqu'au toit, posé en haut du niveau (le rez s'arrête sous la dalle de l'étage).
  const u = levelKit(upper.height)
  const walls1 = u.outer(closed([4100, 4100, 15900, 4100, 15900, 10900, 11550, 10900, 11550, 12900, 4100, 12900]))
  const west1 = u.partition([8450, 4100, 8450, 12900])
  const beds1 = u.partition([4100, 8050, 8450, 8050])
  // Mur de la suite, de 200 mm comme le mur extérieur du balcon qu'il prolonge.
  const suite1 = u.partition([11550, 4100, 11550, 10900], OUTER)
  const bath1 = u.partition([8450, 7050, 11550, 7050])
  const upper1: CanvasElement[] = [
    walls1,
    west1,
    beds1,
    suite1,
    bath1,
    room('bedroom2', box(4200, 4200, 8400, 8000)),
    room('bedroom3', box(4200, 8100, 8400, 12800)),
    room('bathroom', box(8500, 4200, 11450, 7000)),
    room('landing', box(8500, 7100, 11450, 12800)),
    room('masterSuite', box(11650, 4200, 15800, 10800)),
    platform('balcony', box(11650, 11000, 16000, 13000), 50, WOOD_DECK),
    u.opening('door', west1, 0, 3400, { width: 800 }),
    u.opening('door', west1, 0, 4900, { width: 800 }),
    u.opening('door', bath1, 0, 850, { width: 700 }),
    u.opening('door', suite1, 0, 3600, { width: 800 }),
    u.opening('bay', walls1, 2, 2200, { width: 3000, style: 'bay-sliding' }),
    u.opening('window', walls1, 0, 2200),
    u.opening('window', walls1, 0, 5850, { width: 800, height: 600, sillHeight: 1500 }),
    u.opening('window', walls1, 0, 9600),
    u.opening('window', walls1, 1, 5700, { width: 1000 }),
    u.opening('window', walls1, 4, 5250),
    ...furniture(
      [
        // Chambre 2
        ['bed-double', 5150, 6100, 1400, 1900, 270],
        ['nightstand', 4400, 5000, 450, 400, 270],
        ['nightstand', 4400, 7200, 450, 400, 270],
        ['wardrobe-2', 8100, 5000, 1000, 600, 90],
        // Chambre 3
        ['bed-double', 5150, 10000, 1400, 1900, 270],
        ['nightstand', 4400, 8900, 450, 400, 270],
        ['nightstand', 4400, 11100, 450, 400, 270],
        ['desk', 7400, 12450, 1400, 700, 180],
        ['office-chair', 7400, 11700, 600, 600],
        ['wardrobe-2', 8100, 11000, 1000, 600, 90],
        // Salle de bains
        ['bathtub', 9350, 4550, 1700, 700],
        ['shower-rect', 10850, 4600, 1200, 800],
        ['washbasin-double', 11200, 6000, 1400, 500, 90],
        ['wc', 8850, 6000, 400, 700, 270],
        // Palier
        ['plant-pot', 8800, 12400, 400, 400],
        // Suite parentale
        ['bed-king', 14800, 7200, 1800, 2000, 90],
        ['nightstand', 15600, 6025, 450, 400, 90],
        ['nightstand', 15600, 8375, 450, 400, 90],
        ['wardrobe-sliding', 11975, 5400, 2000, 650, 270],
        ['armchair', 12800, 9800, 850, 850],
        // Balcon
        ['planter-box', 13700, 12700, 1500, 500],
        ['chair-garden', 12500, 11700, 550, 600, 180],
        ['chair-garden', 15000, 11700, 550, 600, 180],
      ],
      names,
    ),
    // Toit plat qui couvre aussi le balcon (le cadre de la façade).
    { ...createRoofElement(t('exampleHouses.roof'), box(4000, 4000, 16000, 13000), 'flat'), covering: 'flat' },
  ]

  // La ligne de coupe traverse l'escalier ; elle est commune aux deux niveaux.
  const section = createSectionElement(t('exampleHouses.section'), 'A', [10850, 3200, 10850, Math.max(stairBottom, 14400) + 800])
  return [...onLevel(ground, ground0), ...onLevel(upper, upper1), section]
}

export interface ExampleHouseSpec {
  /** Nombre de niveaux (1 : plain-pied, 2 : R+1). */
  levels: 1 | 2
  /** Format de page (mm), quand le format par défaut ne suffit pas. */
  page?: { width: number; height: number }
  build: (input: ExampleHouseInput) => CanvasElement[]
}

export const EXAMPLE_HOUSES: Record<ExampleHouseId, ExampleHouseSpec> = {
  studio: { levels: 1, build: studio },
  squareHouse: { levels: 1, build: squareHouse },
  garageHouse: { levels: 1, page: { width: 20000, height: 20000 }, build: garageHouse },
  shedHouse: { levels: 1, build: shedHouse },
  modernHouse: { levels: 2, build: modernHouse },
}

/** Ordre d'affichage sur l'accueil. */
export const EXAMPLE_HOUSE_IDS: readonly ExampleHouseId[] = ['studio', 'squareHouse', 'shedHouse', 'garageHouse', 'modernHouse']
