// Après `lingui compile` (`npm run i18n`) : partage le catalogue compilé `src/locales/fr.ts` en deux fichiers,
// sans changer la source unique `src/locales/fr.po` (ADR 0008, D86).
//   - `src/locales/fr.ts`        : textes de l'application et des composants de base, chargés par l'accueil ;
//   - `src/locales/fr-editor.ts` : textes de l'éditeur du plan (`editor.*`, `node.*`, `core.*`), chargés avec
//     lui (`src/i18n/editorCatalog.ts`), pour garder l'accueil sous son budget de poids (`check:weight`).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dirname, '../src/locales')
const source = readFileSync(join(dir, 'fr.ts'), 'utf8')
const start = source.indexOf('JSON.parse(') + 'JSON.parse('.length
const end = source.lastIndexOf(')as Messages')
const messages = JSON.parse(JSON.parse(source.slice(start, end)))

/** Textes de l'éditeur, sauf ceux des composants de base que l'accueil affiche. */
const isEditorText = (id) => /^(editor|node|core)\./.test(id) && !id.startsWith('editor.primitives.')

const app = {}
const editor = {}
for (const [id, message] of Object.entries(messages)) (isEditorText(id) ? editor : app)[id] = message

const file = (part) =>
  `/*eslint-disable*/import type{Messages}from"@lingui/core";export const messages=JSON.parse(${JSON.stringify(JSON.stringify(part))})as Messages;`
writeFileSync(join(dir, 'fr.ts'), file(app))
writeFileSync(join(dir, 'fr-editor.ts'), file(editor))
console.log(`Catalogue partagé : ${Object.keys(app).length} textes de l'application, ${Object.keys(editor).length} de l'éditeur.`)
