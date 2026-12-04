import { mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

/** Mesures de performance (M24, 24.5) : `npm run check:perf`, hors de `npm test`. */
export default mergeConfig(viteConfig, { test: { include: ['src/perf/**/*.perf.ts'], fileParallelism: false } })
