import { describe, expect, it } from 'vitest'
import {
  CURRENT_DOCUMENT_VERSION,
  migrateDocument,
  migrateProject,
  UnsupportedDocumentVersionError,
  type StoredDocument,
  type StoredProject,
} from './migrations'

function v1PlanDocument(): StoredDocument {
  return {
    version: 1,
    unit: 'mm',
    page: { width: 20000, height: 15000, background: '#ffffff' },
    plan: {
      scale: 50,
      gridSize: 100,
      snapToGrid: true,
      defaultWallThickness: 200,
      defaultWallHeight: 2500,
      northAngle: 0,
    },
    elements: [
      {
        id: 'w1',
        type: 'wall',
        name: 'Mur 1',
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        points: [0, 0, 4000, 0, 4000, 3000],
        thickness: 200,
        height: 2500,
        fill: '#475569',
      },
      {
        id: 'r1',
        type: 'room',
        name: 'Cuisine',
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        points: [0, 0, 4000, 0, 4000, 3000, 0, 3000],
        fill: '#3b82f633',
        showLabel: true,
      },
    ],
  }
}

describe('migrateDocument', () => {
  it('la version actuelle est 4', async () => {
    expect(CURRENT_DOCUMENT_VERSION).toBe(4)
  })

  it('un document v1 passe en v4 sans perdre aucun élément', async () => {
    const source = v1PlanDocument()
    const snapshot = structuredClone(source)
    const migrated = (await migrateDocument(source))

    expect(migrated.version).toBe(4)
    expect(migrated.elements).toHaveLength(snapshot.elements.length)
    // Hors rattachement au niveau, chaque élément est identique.
    expect(migrated.elements.map(({ levelId: _levelId, ...el }) => el)).toEqual(snapshot.elements)
    expect(migrated.page).toEqual(snapshot.page)
    expect(migrated.plan).toEqual({ ...snapshot.plan, northAngle: 0 })
    expect(migrated.unit).toBe('mm')
  })

  it('un plan reçoit un niveau « Rez-de-chaussée » qui porte tous ses éléments', async () => {
    const migrated = (await migrateDocument(v1PlanDocument()))
    expect(migrated.levels).toHaveLength(1)
    const [level] = migrated.levels!
    expect(level.name).toBe('Rez-de-chaussée')
    expect(level.elevation).toBe(0)
    expect(level.height).toBe(2500) // l'ancienne hauteur de mur par défaut
    expect(migrated.elements.every((el) => el.levelId === level.id)).toBe(true)
  })

  it('un visuel change de version sans recevoir de niveau', async () => {
    const design: StoredDocument = {
      version: 2,
      unit: 'px',
      page: { width: 1080, height: 1080, background: '#ffffff' },
      elements: [],
    }
    const migrated = (await migrateDocument(design))
    expect(migrated.version).toBe(4)
    expect(migrated.levels).toBeUndefined()
  })

  it('un plan v3 reçoit un nord en haut (0°) sans autre changement', async () => {
    const { northAngle: _omit, ...oldPlan } = v1PlanDocument().plan!
    const v3 = { ...v1PlanDocument(), version: 3, plan: oldPlan } as unknown as StoredDocument
    const migrated = (await migrateDocument(v3))
    expect(migrated.version).toBe(4)
    expect(migrated.plan).toEqual({ ...oldPlan, northAngle: 0 })
    expect(migrated.elements).toEqual(v3.elements)
  })

  it('un nord déjà réglé est conservé', async () => {
    const v3 = { ...v1PlanDocument(), version: 3 }
    v3.plan!.northAngle = 135
    expect((await migrateDocument(v3)).plan?.northAngle).toBe(135)
  })

  it('ne modifie pas le document reçu', async () => {
    const source = v1PlanDocument()
    const snapshot = structuredClone(source)
    await migrateDocument(source)
    expect(source).toEqual(snapshot)
  })

  it('un document déjà à jour est renvoyé tel quel', async () => {
    const current = { ...v1PlanDocument(), version: 4 }
    expect((await migrateDocument(current))).toBe(current)
  })

  it.each([0, 5, 1.5, Number.NaN])('refuse la version %s', async (version) => {
    await expect(migrateDocument({ ...v1PlanDocument(), version })).rejects.toThrow(
      UnsupportedDocumentVersionError,
    )
  })
})

describe('migrateProject', () => {
  const base: Omit<StoredProject, 'document'> = {
    id: 'p1',
    name: 'Maison',
    kind: 'plan',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  }

  it('migre le document et garde le reste du projet', async () => {
    const project = (await migrateProject({ ...base, document: v1PlanDocument() }))
    expect(project.document.version).toBe(4)
    expect(project.name).toBe('Maison')
    expect(project.updatedAt).toBe(base.updatedAt)
  })

  it('renvoie le même objet si rien ne change', async () => {
    const project: StoredProject = { ...base, document: { ...v1PlanDocument(), version: 4 } }
    expect((await migrateProject(project))).toBe(project)
  })
})
