import { expect, test } from 'vitest'
import packageJson from '../package.json'

test('version module loads', async () => {
  const mod = await import('./index')
  expect(mod.version).toBe(packageJson.version)
})

test('createFabricsMcpServer is a function', async () => {
  const mod = await import('./index')
  expect(typeof mod.createFabricsMcpServer).toBe('function')
})
