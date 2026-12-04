/**
 * Grille de boîtes englobantes (M24, 24.5) : retrouve vite les boîtes qui touchent une zone, au lieu
 * de les parcourir toutes. Sert aux calculs qui comparaient chaque élément à tous les autres (temps
 * qui croît avec le carré du nombre d'éléments).
 */
export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface BoxGrid {
  /** Indices des boîtes qui touchent `box` (bords compris), dans l'ordre croissant. */
  query(box: Box): number[]
}

export function boxesTouch(a: Box, b: Box): boolean {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY
}

export function createBoxGrid(boxes: readonly Box[]): BoxGrid {
  const finite = boxes.filter((box) => Number.isFinite(box.minX) && Number.isFinite(box.maxX) && Number.isFinite(box.minY) && Number.isFinite(box.maxY))
  // Boîte vide ou non finie : pas de grille, on compare tout (résultat identique).
  if (finite.length !== boxes.length || boxes.length === 0) {
    return { query: (box) => boxes.flatMap((other, index) => (boxesTouch(box, other) ? [index] : [])) }
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const box of boxes) {
    minX = Math.min(minX, box.minX)
    minY = Math.min(minY, box.minY)
    maxX = Math.max(maxX, box.maxX)
    maxY = Math.max(maxY, box.maxY)
  }
  const side = Math.max(1, Math.ceil(Math.sqrt(boxes.length)))
  const cellX = (maxX - minX) / side || 1
  const cellY = (maxY - minY) / side || 1
  const column = (x: number) => Math.min(side - 1, Math.max(0, Math.floor((x - minX) / cellX)))
  const row = (y: number) => Math.min(side - 1, Math.max(0, Math.floor((y - minY) / cellY)))
  const cells: number[][] = Array.from({ length: side * side }, () => [])
  boxes.forEach((box, index) => {
    for (let c = column(box.minX); c <= column(box.maxX); c++) {
      for (let r = row(box.minY); r <= row(box.maxY); r++) cells[c * side + r].push(index)
    }
  })
  return {
    query(box) {
      const found = new Set<number>()
      for (let c = column(box.minX); c <= column(box.maxX); c++) {
        for (let r = row(box.minY); r <= row(box.maxY); r++) {
          for (const index of cells[c * side + r]) if (boxesTouch(box, boxes[index])) found.add(index)
        }
      }
      return [...found].sort((a, b) => a - b)
    },
  }
}
