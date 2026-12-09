import { describe, expect, it } from 'vitest'
import type { SceneNodeData } from '../sceneTypes'
import { sceneLevelIdOf, sceneNodeIdsOf } from './sceneTargets'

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

describe('éléments Fabrics → nœuds Fabrics (« Voir sur le plan »)', () => {
  it('un mur à plusieurs côtés donne tous ses nœuds ; un nœud natif garde son identifiant', () => {
    expect(sceneNodeIdsOf(nodes, ['W1'])).toEqual(['wall_W1', 'wall_W1__1'])
    expect(sceneNodeIdsOf(nodes, ['R1', 'wall_native'])).toEqual(['zone_R1', 'wall_native'])
    expect(sceneNodeIdsOf(nodes, ['inconnu'])).toEqual([])
  })

  it('niveau par son identifiant Fabrics ; aucun niveau : null', () => {
    expect(sceneLevelIdOf(nodes, 'L0')).toBe('level_a')
    expect(sceneLevelIdOf(nodes, 'level_a')).toBe('level_a')
    expect(sceneLevelIdOf(nodes, null)).toBeNull()
    expect(sceneLevelIdOf(nodes, 'L9')).toBeNull()
  })
})
