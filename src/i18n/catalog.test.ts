// Catalogue unique des textes (ADR 0008, D86) : `src/locales/fr.po`, compilé dans `src/locales/fr.ts`.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { compileMessageOrThrow } from '@lingui/message-utils/compileMessage'
import { parsePo } from 'pofile-ts'
import { describe, expect, it } from 'vitest'
import { messages as appMessages } from '../locales/fr'
import { messages as editorMessages } from '../locales/fr-editor'
import { hasMessage, t, tList } from './t'

const root = resolve(__dirname, '../..')
/** Les deux fichiers compilés (application, éditeur) réunis : tout `fr.po`. */
const messages = { ...appMessages, ...editorMessages }

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) sourceFiles(path, out)
    else if (/\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(path)
  }
  return out
}

describe('catalogue des textes', () => {
  it('rend un texte, une variable, un pluriel et une liste', () => {
    expect(t('home.title')).toBe('Projets récents')
    expect(t('home.noSearchResult', { query: 'villa' })).toBe('Aucun projet ne correspond à « villa ».')
    expect(t('wallLock.lock', { count: 1 })).toBe('Verrouiller ce mur')
    expect(t('wallLock.lock', { count: 3 })).toBe('Verrouiller ces 3 murs')
    expect(tList('hints.wall.tips').length).toBeGreaterThan(1)
  })

  it('les fichiers compilés sont à jour avec fr.po (sinon : npm run i18n)', () => {
    const po = parsePo(readFileSync(resolve(root, 'src/locales/fr.po'), 'utf8'))
    const fromPo = Object.fromEntries(po.items.map((item) => [item.msgid, compileMessageOrThrow(item.msgstr[0] ?? '')]))
    expect(Object.keys(messages).sort()).toEqual(Object.keys(fromPo).sort())
    for (const [id, compiled] of Object.entries(fromPo)) expect(messages[id], id).toEqual(compiled)
    // L'accueil ne charge que `fr.ts` : aucun texte de l'éditeur n'y est, aucun texte n'est dans les deux.
    expect(Object.keys(appMessages).filter((id) => /^(editor|node|core)\./.test(id) && !id.startsWith('editor.primitives.'))).toEqual([])
    expect(Object.keys(appMessages).filter((id) => Object.hasOwn(editorMessages, id))).toEqual([])
  })

  it('chaque texte demandé par le code existe dans le catalogue', () => {
    const missing: string[] = []
    const ids = Object.keys(messages)
    for (const file of sourceFiles(resolve(root, 'src'))) {
      const code = readFileSync(file, 'utf8')
      for (const match of code.matchAll(/\b(?:t|tr|tList|hasMessage)\(\s*(['`])([A-Za-z0-9_.-]+?)(\$\{|\1)/g)) {
        const [, , id, end] = match
        const known = end === '${' ? ids.some((key) => key.startsWith(`fabrics.${id}`)) : hasMessage(id) || ids.some((key) => key.startsWith(`fabrics.${id}.0`))
        if (!known) missing.push(`${file.slice(root.length + 1)} : ${id}`)
      }
    }
    expect(missing).toEqual([])
    // Relit tout le code de `src/` : environ 2 s seul, bien plus quand toute la suite tourne.
  }, 30_000)
})
