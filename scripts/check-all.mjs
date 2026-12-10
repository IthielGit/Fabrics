// Vérification complète (M17, mécanisme anti-régression du roadmap) : `npm run check:all`.
//
// Enchaîne : build, poids de l'accueil, lint (oxlint), tests Vitest (dont la baseline `src/baseline` et le test
// d'architecture `src/architecture.test.ts`), tests des modules (Vitest, comparés à leur référence),
// contrôle des scripts SQL (PGlite, M23), puis détection de copier-coller dans `src/` (jscpd, accord de
// l'utilisateur le 2026-11-18), croissance du temps de calcul (M24), gardes « Fabrics unifié » et affichage réel en cm (M24 bis). Toutes les étapes tournent, puis la liste des échecs est donnée ; `--sans-modules` saute l'étape longue.
import { spawnSync } from 'node:child_process'

const STEPS = [
  // `npm run build` (`tsc -b`) vérifie aussi les types des modules (projets référencés).
  ['Build', ['run', 'build']],
  // Lot Performance 2 : l'accueil reste léger (budget de poids, sans moteur 3D), d'après le build.
  ['Poids de l’accueil (build)', ['run', 'check:weight']],
  ['Lint (oxlint, application et modules)', ['run', 'lint']],
  ['Tests Fabrics (Vitest, baseline, architecture)', ['test']],
  // M23 : scripts SQL de Supabase exécutés dans PGlite, règles d'accès vérifiées.
  ['Scripts SQL et règles d’accès (PGlite)', ['run', 'check:sql']],
  ['Doublons de code (jscpd)', ['run', 'check:duplicates']],
  // M24 bis (ADR 0008) : gardes « Fabrics unifié » (unités, nommage, doublons de tout le code, capacités,
  // valeurs par défaut), toutes bloquantes depuis U10 ; seuls les doublons gardent une référence.
  ['Gardes Fabrics unifié', ['run', 'check:unified']],
  // M24 (24.5) : croissance du temps de calcul entre des plans de 500 et 1 000 éléments (pas de seuil
  // en millisecondes, qui dépend de la machine ; les seuils D24-1 : `npm run check:perf`).
  ['Croissance du temps de calcul (plans générés)', ['run', 'check:perf'], { PERF_QUICK: '1' }],
  // M24 bis, garde 2 : la maison d'exemple ouverte dans Chromium, aucune longueur en m ou en mm à l'écran.
  ['Affichage réel en cm (Chromium)', ['run', 'check:display']],
  // M24 bis, U3 : tests des modules sous Vitest, comparés à baseline/module-tests/known-failures.json.
  // En dernier : c'est l'étape longue (environ une heure) ; les contrôles rapides donnent leur verdict avant.
  ['Tests des modules (Vitest)', ['run', 'test:modules']],
]

// `--sans-modules` : tout sauf les tests des modules (quelques minutes), pour le travail courant.
// Avant une mise en ligne, `npm run check:all` complet reste obligatoire.
const skipModules = process.argv.includes('--sans-modules')
const started = Date.now()
const failed = []
// Toutes les étapes tournent, même après un échec : un seul passage donne la liste complète à corriger.
for (const [label, args, env] of STEPS) {
  if (skipModules && args.includes('test:modules')) {
    console.log(`\n— ${label} : non lancés (--sans-modules)`)
    continue
  }
  console.log(`\n=== ${label} ===`)
  const t0 = Date.now()
  // Une seule chaîne de commande (arguments fixes) : `npm` trouvé par le shell, sans l'avertissement DEP0190.
  const result = spawnSync(['npm', ...args].join(' '), { stdio: 'inherit', shell: true, env: { ...process.env, ...env } })
  const seconds = Math.round((Date.now() - t0) / 1000)
  if (result.status !== 0) {
    console.error(`\n✗ ${label} : échec (${seconds} s).`)
    failed.push(label)
    // Sans build, les étapes suivantes n'ont pas de sens.
    if (label === 'Build') break
    continue
  }
  console.log(`✓ ${label} (${seconds} s)`)
}
const total = Math.round((Date.now() - started) / 1000)
if (failed.length) {
  console.error(`\n✗ check:all en échec (${total} s) : ${failed.join(', ')}`)
  process.exit(1)
}
console.log(`\n✓ check:all réussi en ${total} s${skipModules ? ' (sans les tests des modules)' : ''}`)
