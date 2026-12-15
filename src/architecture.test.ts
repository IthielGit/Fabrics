/**
 * Test d'architecture (M17, mécanisme anti-duplication du roadmap).
 *
 * 1. Le code de Fabrics (`src/`) n'importe Fabrics que par les exports publics de ses paquets
 *    (`@fabrics/*`), jamais par un chemin vers `packages/`, `apps/`, `plugins/` ni vers leur `src/`.
 * 2. Aucun module retiré (voir `docs/adr/0003-doublons.md`) n'est importé. La liste grandit à
 *    chaque retrait (M19 : vue 3D de Fabrics, M22 : export IFC de Fabrics, M24 bis U1 : `pdfkit` et
 *    les exports PDF de Fabrics `exportSheetsToPdf` / `exportFloorplanPdf`).
 * 3. Lot Performance 2 : l'accueil (tout ce que `main.tsx` importe sans `import()`) ne charge ni le
 *    moteur de Fabrics ni three.js ; l'éditeur et les conversions de scène viennent à la demande.
 */
import { describe, expect, it } from 'vitest'

/** Texte de chaque fichier source de `src/` (lu par Vite, sans module Node). */
const SOURCES = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Modules retirés : motif d'import interdit et raison (ADR). */
const RETIRED: readonly { pattern: RegExp; reason: string }[] = [
  { pattern: /features\/export\/ifc$/, reason: 'M22 (D22-4) : export IFC2x3 de Fabrics remplacé par l’exportateur IFC4 de Fabrics' },
  { pattern: /^pdfkit(?:\/|$)/, reason: 'M24 bis U1 (ADR 0007) : un seul export PDF de plan, celui de Fabrics (jsPDF, src/features/export)' },
]

/** Exports PDF de Fabrics retirés (M24 bis U1, ADR 0007) : aucun fichier de `src/` ne doit les nommer. */
const RETIRED_PDF_EXPORTS = /\b(?:exportSheetsToPdf|exportFloorplanPdf)\b/

const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g

function importsOf(text: string): string[] {
  return [...text.matchAll(IMPORT)].map((m) => m[1] ?? m[2])
}

const files = Object.entries(SOURCES)

describe('architecture de Fabrics', () => {
  it('trouve les fichiers sources', () => {
    expect(files.length).toBeGreaterThan(100)
  })

  it("n'importe jamais le code interne de Fabrics par un chemin", () => {
    const offenders = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => /^(?:\.\.\/)+(?:packages|apps|plugins)\/|@fabrics\/[^/]+\/src\b/.test(spec))
        .map((spec) => `${file} → ${spec}`),
    )
    expect(offenders).toEqual([])
  })

  // M18 (ADR 0004) : un seul point d'entrée vers la scène Fabrics, `src/features/scene/`.
  // M19 : `src/i18n/` (système de traduction de Fabrics, A1) et `src/editor-host/` (branchement de l'éditeur, A2).
  // M24 bis (U4) : sauf `@fabrics/core/units`, la mise en forme unique des unités, permise partout,
  // (U5c, B7) `@fabrics/core/defaults`, les valeurs par défaut partagées, et (U5e, B14)
  // `@fabrics/core/values`, l'égalité de valeurs unique, et (U6, C9) `@fabrics/core/shortcuts`, la table
  // unique des raccourcis. (U9) La coque de l'éditeur (`src/components/editor-shell/`, ex-`apps/editor`) aussi.
  // M24 ter (B4) : `@fabrics/core/files`, le nettoyage unique des noms de fichiers téléchargés.
  it("n'importe @fabrics/core que depuis src/features/scene/, src/i18n/, src/editor-host/ et la coque de l'éditeur", () => {
    const offenders = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => spec.startsWith('@fabrics/core') && spec !== '@fabrics/core/units' && spec !== '@fabrics/core/defaults' && spec !== '@fabrics/core/values' && spec !== '@fabrics/core/shortcuts' && spec !== '@fabrics/core/files' && !file.startsWith('./features/scene/') && !file.startsWith('./i18n/') && !file.startsWith('./editor-host/') && !file.startsWith('./components/editor-shell/'))
        .map((spec) => `${file} → ${spec}`),
    )
    expect(offenders).toEqual([])
  })

  it("n'importe aucun module retiré", () => {
    const offenders = files.flatMap(([file, text]) =>
      importsOf(text).flatMap((spec) =>
        RETIRED.filter((r) => r.pattern.test(spec)).map((r) => `${file} → ${spec} (${r.reason})`),
      ),
    )
    expect(offenders).toEqual([])
  })

  // M24 bis (U5c, A2) : angles et raccords des murs calculés par le moteur (`scene/wallOutlines.ts`).
  // L'ancien calcul ne sert plus qu'à l'éditeur Konva des plans, retiré en U6.
  it('calcule les angles de murs avec le moteur seulement', () => {
    const offenders = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => /geometry\/wallJoins$/.test(spec) && !file.startsWith('./components/editor/'))
        .map((spec) => `${file} → ${spec}`),
    )
    const tJunctions = files.filter(([, text]) => /\btJunctionAdjustments\b/.test(text)).map(([file]) => file)
    expect([...offenders, ...tJunctions]).toEqual([])
  })

  // M24 bis (U5c, B3-B4) : opérations sur polygones et zones fermées par les murs du moteur
  // (`scene/polygonOps.ts`, `scene/wallZones.ts`) ; petites fonctions du plan dans `geometry/polygon.ts`.
  // U5e (B14) : une seule égalité de valeurs JSON, `scene/deepEqual.ts`.
  it('garde une seule copie des fonctions de géométrie', () => {
    const SMALL = /\bfunction (?:signedArea|signedAreaOfPairs|ringArea|pairsArea|pointInRing|pairInRing|pointInPolygon|pointInOrOnRing|inRing|polygonAreaM2|areaOf)\b/
    const copies = files.filter(([file, text]) => file !== './features/geometry/polygon.ts' && file !== './features/scene/deepEqual.ts' && SMALL.test(text)).map(([file]) => file)
    const zones = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => /geometry\/(?:regions|planarGraph|polygonClip|polygonPieces)$/.test(spec) && !file.startsWith('./components/editor/'))
        .map((spec) => `${file} → ${spec}`),
    )
    expect([...copies, ...zones]).toEqual([])
  })

  // M24 bis (U5f, D88) : la lecture du plan (`scene/view/planReading.ts`) est la seule lecture de la scène
  // en document, dans un seul sens : elle n'importe rien de ce qui écrit la scène, et seuls les modules
  // listés ici la lisent, avec les mesures de performance et le dossier de revue (les autres passent par
  // `storedScene.ts`).
  it('lit le plan à sens unique, par une seule fonction', () => {
    const READERS = new Set([
      './features/scene/storedScene.ts',
      './features/scene/sceneBinding.ts',
      './features/scene/migrate/bulkMigration.ts',
      './features/ifc/exportIfc.ts',
      './features/ifc/importIfc.ts',
    ])
    const readers = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => /view\/planReading$|^\.\/planReading$/.test(spec) && !READERS.has(file) && !/\.(?:perf|review)\.ts$/.test(file))
        .map((spec) => `${file} → ${spec}`),
    )
    const writers = importsOf(SOURCES['./features/scene/view/planReading.ts'])
      .filter((spec) => /(?:sceneBinding|nativeNodes|fromFabrics|sceneEdits)$/.test(spec))
      .map((spec) => `planReading.ts → ${spec}`)
    const copies = files.filter(([file, text]) => file !== './features/scene/view/planReading.ts' && /\bfunction readPlan\b|\bsceneToFabricsView\b/.test(text)).map(([file]) => file)
    expect([...readers, ...writers, ...copies]).toEqual([])
  })

  // M24 bis (U6) : plus de chemin retour « document Fabrics → scène » pour l'éditeur. Seuls les anciens
  // plans enregistrés sans scène (projet, copie de secours, version) sont convertis, une fois, à leur
  // ouverture, par `migrate/legacyPlan.ts`.
  it("n'écrit jamais le plan depuis le document Fabrics (anciens fichiers seulement)", () => {
    const LEGACY_OPENERS = new Set([
      './features/scene/storedScene.ts',
      './features/scene/sceneBinding.ts',
      './features/scene/migrate/bulkMigration.ts',
      './components/editor/RescueBanner.tsx',
      './components/editor/usePendingRestore.ts',
    ])
    const openers = files.flatMap(([file, text]) =>
      importsOf(text)
        .filter((spec) => /migrate\/legacyPlan$|^\.\/legacyPlan$/.test(spec) && !LEGACY_OPENERS.has(file) && !/\.(?:perf|review)\.ts$/.test(file))
        .map((spec) => `${file} → ${spec}`),
    )
    const returnPath = files
      .filter(([, text]) => /\b(?:planToScene|rebuildScene|keepNativeNodes)\b/.test(text))
      .map(([file]) => file)
      .filter((file) => file !== './architecture.test.ts')
    expect([...openers, ...returnPath]).toEqual([])
  })

  it('lit les raccourcis dans la table unique (@fabrics/core/shortcuts, M24 bis U6 C9)', () => {
    const KEY_TO_ACTION = /return\s+'(?:tool|nudge)-[a-z]+'|^\s*'?[a-z0-9?]+'?\s*:\s*'(?:tool|nudge)-[a-z]+'\s*,/m
    const offenders = files.filter(([, text]) => KEY_TO_ACTION.test(text)).map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it("n'utilise pas les exports PDF de Fabrics retirés (exportSheetsToPdf, exportFloorplanPdf)", () => {
    const offenders = files.filter(([, text]) => RETIRED_PDF_EXPORTS.test(text)).map(([file]) => file)
    expect(offenders).toEqual([])
  })
})

/** Imports chargés avec le fichier (ni `import()` ni `import type`, effacés ou différés). */
const STATIC_IMPORT = /^\s*(?:import|export)(?!\s+type\s)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm

function resolveRelative(from: string, spec: string): string | undefined {
  const parts = from.split('/').slice(0, -1)
  for (const piece of spec.split('/')) {
    if (piece === '..') parts.pop()
    else if (piece !== '.') parts.push(piece)
  }
  const base = parts.join('/')
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((candidate) => candidate in SOURCES)
}

/** Moteur de Fabrics et 3D : interdits à l'accueil. Les traductions seules (`@fabrics/core/i18n`) sont permises. */
const ENGINE = /^(?:@fabrics\/(?:core|editor|viewer|nodes|plugin-[a-z-]+)|three|three\/.*|@react-three\/.*)$/

describe('poids de l’accueil (lot Performance 2)', () => {
  it('ce que main.tsx charge sans import() ne contient ni le moteur de Fabrics ni three.js', () => {
    const seen = new Set<string>()
    const parent = new Map<string, string>()
    const queue = ['./main.tsx']
    const offenders: string[] = []
    while (queue.length > 0) {
      const file = queue.shift() as string
      if (seen.has(file)) continue
      seen.add(file)
      for (const match of SOURCES[file].matchAll(STATIC_IMPORT)) {
        const spec = match[1] ?? match[2]
        if (ENGINE.test(spec)) {
          const chain = [file]
          while (parent.has(chain[0])) chain.unshift(parent.get(chain[0]) as string)
          offenders.push(`${chain.join(' → ')} → ${spec}`)
        }
        if (!spec.startsWith('.')) continue
        const target = resolveRelative(file, spec)
        if (target && !seen.has(target)) {
          if (!parent.has(target)) parent.set(target, file)
          queue.push(target)
        }
      }
    }
    expect(seen.size).toBeGreaterThan(20)
    expect(offenders).toEqual([])
  })
})
