import { describe, expect, it } from 'vitest'
import type { SceneNodeData } from '../sceneTypes'
import { pascalLevelIdOf, pascalNodeIdsOf } from './pascalTargets'

const node = (id: string, type: string, fabricsId?: string): SceneNodeData =>
  ({ id, type, parentId: null, ...(fabricsId ? { metadata: { fabrics: { id: fabricsId } } } : {}) }) as SceneNodeData

const nodes = Object.fromEntries(
  [
    node('level_a', 'level', 'L0'),
    node('wall_W1', 'wall', 'W1'),
    node('wall_W1__1', 'wall', 'W1'),
    node('zone_R1', 'zone', 'R1'),
    node('wall_native', 'wall'),
  ].map((n) => [n.id, n]),
)

describe('éléments Fabrics → nœuds Pascal (« Voir sur le plan »)', () => {
  it('un mur à plusieurs côtés donne tous ses nœuds ; un nœud natif garde son identifiant', () => {
    expect(pascalNodeIdsOf(nodes, ['W1'])).toEqual(['wall_W1', 'wall_W1__1'])
    expect(pascalNodeIdsOf(nodes, ['R1', 'wall_native'])).toEqual(['zone_R1', 'wall_native'])
    expect(pascalNodeIdsOf(nodes, ['inconnu'])).toEqual([])
  })

  it('niveau par son identifiant Fabrics ; aucun niveau : null', () => {
    expect(pascalLevelIdOf(nodes, 'L0')).toBe('level_a')
    expect(pascalLevelIdOf(nodes, 'level_a')).toBe('level_a')
    expect(pascalLevelIdOf(nodes, null)).toBeNull()
    expect(pascalLevelIdOf(nodes, 'L9')).toBeNull()
  })
})
