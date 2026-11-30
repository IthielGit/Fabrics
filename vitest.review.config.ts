import { mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

/** Dossier de revue des gates G3, G4 et G7 (M24, 24.6) : `npm run review:dossier`, hors de `npm test`. */
export default mergeConfig(viteConfig, { test: { include: ['src/review/**/*.review.ts'], fileParallelism: false } })
