/**
 * Égalité de valeurs JSON, quel que soit l'ordre des propriétés (clés `undefined` ignorées : le JSON
 * ne les garde pas). Celle du moteur, seule copie (U5e, B14) : scène, versions, collaboration.
 */
export { sameValue as deepEqual } from '@fabrics/core/values'
