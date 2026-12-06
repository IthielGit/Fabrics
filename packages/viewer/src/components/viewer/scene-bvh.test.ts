import { describe, expect, test } from 'vitest'
import { Mesh } from 'three'
import { isSceneBvhExcluded } from './scene-bvh'

describe('scene BVH exclusions', () => {
  test('keeps annotation meshes on their normal raycast path', () => {
    expect(isSceneBvhExcluded(new Mesh())).toBe(false)

    const annotation = new Mesh()
    annotation.userData.excludeFromBvh = true

    expect(isSceneBvhExcluded(annotation)).toBe(true)
  })
})
