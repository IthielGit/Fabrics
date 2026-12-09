// Noms écrits dans les fichiers IFC exportés avant M24 bis (U10, ADR 0008). Ils restent lus à l'import
// pour que les fichiers déjà échangés gardent leurs identifiants ; aucun nouvel export ne les écrit.

/** Groupe de propriétés portant l'identité de scène (`NodeId`, `NodeType`) de chaque produit. */
export const SCENE_IDENTITY_PSET = 'FabricsScene'
/** Ancien nom de ce groupe. */
export const LEGACY_SCENE_IDENTITY_PSET = 'Pascal'

/** Groupe de propriétés qui décrit une collection d'objets. */
export const COLLECTION_PSET = 'FabricsCollection'
/** Ancien nom de ce groupe. */
export const LEGACY_COLLECTION_PSET = 'PascalCollection'

export const isSceneIdentityPset = (name: unknown): boolean =>
  name === SCENE_IDENTITY_PSET || name === LEGACY_SCENE_IDENTITY_PSET

export const isCollectionPset = (name: unknown): boolean =>
  name === COLLECTION_PSET || name === LEGACY_COLLECTION_PSET
