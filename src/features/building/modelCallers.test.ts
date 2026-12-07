import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// M24 bis, U5b : la 3D, les feuilles et l'export des métrés construisaient le modèle du bâtiment chacun à
// sa façon, et deux d'entre eux oubliaient les toitures dessinées dans l'éditeur de plan. Tout appel qui
// détaille ses champs doit passer `nativeRoofs` (ou passer le document entier).

const SRC = join(__dirname, '../..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

describe('modèle du bâtiment : un seul jeu de données', () => {
  it('chaque appel détaillé passe les toitures dessinées dans l’éditeur', () => {
    const missing: string[] = []
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(/buildBuildingModel\(\s*\{([^}]*)\}/g)) {
        if (!match[1]!.includes('nativeRoofs')) missing.push(relative(SRC, file))
      }
    }
    expect(missing).toEqual([])
  })
})
