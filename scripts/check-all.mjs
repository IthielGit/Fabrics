// Vérification complète (M17, mécanisme anti-régression du roadmap) : `npm run check:all`.
//
// Enchaîne : build, poids de l'accueil, lint (oxlint), tests Vitest (dont la baseline `src/baseline` et le test
// d'architecture `src/architecture.test.ts`), tests de Pascal (bun, comparés à leur référence) et
// lint de Pascal (Biome), contrôle des scripts SQL (PGlite, M23), puis détection de copier-coller dans `src/` (jscpd, accord de
// l'utilisateur le 2026-11-18), croissance du temps de calcul (M24), gardes « Fabrics unifié » et affichage réel en cm (M24 bis). S'arrête au premier échec.
import { spawnSync } from 'node:child_process'

const STEPS = [
  // M18 : `src/features/scene/` importe la version compilée de `@pascal-app/core` (ADR 0002 § 5) ;
  // les tests de Pascal ont besoin de tous ses paquets compilés (comme la CI).
  ['Compilation des paquets de Pascal', ['run', 'build:pascal']],
  ['Build', ['run', 'build']],
  // Lot Performance 2 : l'accueil reste léger (budget de poids, sans moteur 3D), d'après le build.
  ['Poids de l’accueil (build)', ['run', 'check:weight']],
  ['Lint Fabrics (oxlint)', ['run', 'lint']],
  ['Tests Fabrics (Vitest, baseline, architecture)', ['test']],
  ['Tests Pascal (bun)', ['run', 'test:pascal']],
  ['Lint Pascal (Biome)', ['run', 'lint:pascal']],
  // M23 : scripts SQL de Supabase exécutés dans PGlite, règles d'accès vérifiées.
  ['Scripts SQL et règles d’accès (PGlite)', ['run', 'check:sql']],
  ['Doublons de code (jscpd)', ['run', 'check:duplicates']],
  // M24 bis (ADR 0008) : gardes « Fabrics unifié » (unités, nommage, doublons de tout le code, capacités,
  // valeurs par défaut), en cliquet sur `baseline/unified/` : aucun nouvel écart n'entre.
  ['Gardes Fabrics unifié', ['run', 'check:unified']],
  // M24 (24.5) : croissance du temps de calcul entre des plans de 500 et 1 000 éléments (pas de seuil
  // en millisecondes, qui dépend de la machine ; les seuils D24-1 : `npm run check:perf`).
  ['Croissance du temps de calcul (plans générés)', ['run', 'check:perf'], { PERF_QUICK: '1' }],
  // M24 bis, garde 2 : la maison d'exemple ouverte dans Chromium, aucune longueur en m ou en mm à l'écran.
  ['Affichage réel en cm (Chromium)', ['run', 'check:display']],
]

const started = Date.now()
for (const [label, args, env] of STEPS) {
  console.log(`\n=== ${label} ===`)
  const t0 = Date.now()
  // Une seule chaîne de commande (arguments fixes) : `npm` trouvé par le shell, sans l'avertissement DEP0190.
  const result = spawnSync(['npm', ...args].join(' '), { stdio: 'inherit', shell: true, env: { ...process.env, ...env } })
  const seconds = Math.round((Date.now() - t0) / 1000)
  if (result.status !== 0) {
    console.error(`\n✗ ${label} : échec (${seconds} s). check:all arrêté.`)
    process.exit(result.status ?? 1)
  }
  console.log(`✓ ${label} (${seconds} s)`)
}
console.log(`\n✓ check:all réussi en ${Math.round((Date.now() - started) / 1000)} s`)
