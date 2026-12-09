import type { SceneStore } from './types'

export * from './disk-artifact-store'
export * from './slug'
export * from './sqlite-scene-store'
export * from './types'

/**
 * Factory for Fabrics's local-first scene store.
 *
 * The store is backed by the runtime's built-in SQLite driver. By default it
 * writes to `~/.fabrics/data/fabrics.db`; set `FABRICS_DB_PATH` for an exact file
 * path or `FABRICS_DATA_DIR` for a directory containing `fabrics.db`.
 */
export async function createSceneStore(env?: NodeJS.ProcessEnv): Promise<SceneStore> {
  const mod = await import('./sqlite-scene-store')
  return new mod.SqliteSceneStore({ env })
}
