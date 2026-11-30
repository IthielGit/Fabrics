/**
 * PDF des métrés par niveau (M24, choix de l'utilisateur du 2026-11-30 pour les grands bâtiments) : un
 * zip, un PDF par niveau du plus bas au plus haut, chacun identique à l'export « Niveau affiché ».
 */
import { unzipSync } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pdfContentStreams } from '../../features/export/pdfText'
import { building01 } from '../../features/scene/migrate/fixtureDocuments'
import { fabricsToScene } from '../../features/scene/migrate/fromFabrics'
import { settleScene } from '../../features/scene/settle'
import { sceneToFabricsView } from '../../features/scene/view/toFabricsView'
import type { Project } from '../../types/document'

const downloadBlob = vi.fn()
vi.mock('../../lib/download', () => ({ downloadBlob: (...args: unknown[]) => downloadBlob(...args) }))
const { exportMetres } = await import('./exportMetres')

const scene = settleScene(fabricsToScene(building01()).scene)
const project: Project = { id: 'imm', name: 'IMM-01', kind: 'plan', document: sceneToFabricsView(scene), scene, createdAt: '', updatedAt: '' }
const base = { format: 'pdf' as const, version: 'execution' as const, includeFurniture: true, fileName: 'Immeuble', sheet: 'a4' as const, orientation: 'landscape' as const }

beforeEach(() => downloadBlob.mockReset())

describe('PDF des métrés par niveau', () => {
  it('un zip avec un PDF par niveau, chacun comme l’export du niveau seul ; progression jusqu’à 1', async () => {
    const steps: number[] = []
    await exportMetres(project, { ...base, scope: 'building', activeLevelId: null, pdfPerLevel: true, onProgress: (f) => steps.push(f) })
    expect(downloadBlob).toHaveBeenCalledTimes(1)
    const [zip, zipName] = downloadBlob.mock.calls[0] as [Blob, string]
    expect(zipName).toBe('Immeuble-execution.zip')
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    const levels = project.document.levels ?? []
    expect(Object.keys(files)).toEqual(['Rez-de-chaussée', 'R+1', 'R+2', 'R+3'].map((n) => `Immeuble-execution - ${n}.pdf`))
    expect(steps.at(-1)).toBe(1)
    expect([...steps].sort((a, b) => a - b)).toEqual(steps)

    // Le PDF du R+1 dans le zip = l'export « Niveau affiché » du R+1 (sauf le sous-titre du cartouche).
    const r1 = levels.find((l) => l.name === 'R+1')!
    downloadBlob.mockReset()
    await exportMetres(project, { ...base, scope: 'level', activeLevelId: r1.id })
    const [single] = downloadBlob.mock.calls[0] as [Blob]
    const text = (bytes: Uint8Array) => pdfContentStreams(bytes).join('\n').replace(/\(Métrés — R\+1\)/g, '(Métrés)')
    expect(text(files['Immeuble-execution - R+1.pdf'])).toBe(text(new Uint8Array(await single.arrayBuffer())))
  })

  it('sans la case, ou pour un seul niveau affiché : un seul PDF, comme avant', async () => {
    await exportMetres(project, { ...base, scope: 'building', activeLevelId: null })
    expect((downloadBlob.mock.calls[0] as [Blob, string])[1]).toBe('Immeuble-execution.pdf')
  })
})
