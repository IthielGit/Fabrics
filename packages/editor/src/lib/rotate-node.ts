// Boutons « Tourner à gauche / à droite » des barres d'actions de la sélection (plan 2D et vue 3D) :
// un quart de tour pour les meubles, sanitaires et équipements posés. Les objets accrochés à un mur
// suivent le mur et n'ont pas ces boutons (voir `yawRotationPatch`).
import { type AnyNode, type AnyNodeId, useScene } from '@fabrics/core'
import { registryMoveDisabled } from './node-action-movement'
import { QUARTER_TURN, yawRotationPatch } from './node-rotation'
import { sfxEmitter } from './sfx-bus'

/** Vrai si l'objet peut être tourné d'un quart de tour depuis sa barre d'actions. */
export function canQuarterTurn(node: AnyNode | null | undefined): boolean {
  return !!node && !registryMoveDisabled(node) && yawRotationPatch(node, QUARTER_TURN) !== null
}

/** Tourne l'objet d'un quart de tour : `1` vers la gauche, `-1` vers la droite (une étape d'annulation). */
export function quarterTurnNode(id: AnyNodeId, direction: 1 | -1): void {
  const node = useScene.getState().nodes[id]
  const patch = node ? yawRotationPatch(node, direction * QUARTER_TURN) : null
  if (!patch) return
  useScene.getState().updateNode(id, patch as Partial<AnyNode>)
  sfxEmitter.emit('sfx:item-rotate')
}
