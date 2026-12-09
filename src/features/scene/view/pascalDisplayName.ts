/**
 * Noms que l'éditeur garde en anglais dans la scène (M19 B7) : pièces de son catalogue (« Bedroom 2 ») et
 * noms par défaut de ses outils (« Roof 1 »). L'éditeur les traduit à l'affichage ; Fabrics fait de même
 * dans ses vues et métrés, sans jamais modifier la scène (la numérotation et le MCP lisent l'anglais).
 * La traduction vient du catalogue (`fabrics.sceneName.<nom anglais>`). Un nom tapé par l'utilisateur
 * reste tel quel.
 */
import { hasMessage, t } from '../../../i18n/t'

/** Même découpage que l'éditeur (`roomNameParts`) : espaces, nom, numéro facultatif, espaces. */
const NAME_PARTS = /^(\s*)(.*?)(\s+\d+)?(\s*)$/

export function pascalDisplayName(name: string): string {
  const match = NAME_PARTS.exec(name)
  const base = match?.[2] ?? ''
  if (!base || !hasMessage(`sceneName.${base}`)) return name
  return `${match?.[1] ?? ''}${t(`sceneName.${base}`)}${match?.[3] ?? ''}${match?.[4] ?? ''}`
}
