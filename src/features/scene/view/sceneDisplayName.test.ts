import { describe, expect, it } from 'vitest'
import { sceneDisplayName } from './sceneDisplayName'

describe('sceneDisplayName', () => {
  it('traduit une pièce du catalogue de Fabrics en gardant son numéro', () => {
    expect(sceneDisplayName('Bedroom 2')).toBe('Chambre 2')
    expect(sceneDisplayName('Kitchen')).toBe('Cuisine')
  })

  it('traduit les noms par défaut des outils', () => {
    expect(sceneDisplayName('Roof 1')).toBe('Toiture 1')
    expect(sceneDisplayName('Staircase 3')).toBe('Escalier 3')
    expect(sceneDisplayName('Wall 12')).toBe('Mur 12')
  })

  it('laisse tel quel un nom tapé par l’utilisateur', () => {
    expect(sceneDisplayName('Séjour côté jardin')).toBe('Séjour côté jardin')
    expect(sceneDisplayName('Wall street')).toBe('Wall street')
    expect(sceneDisplayName('')).toBe('')
  })

  it('ignore les clés héritées des objets JavaScript', () => {
    expect(sceneDisplayName('constructor')).toBe('constructor')
    expect(sceneDisplayName('__proto__ 2')).toBe('__proto__ 2')
  })
})
