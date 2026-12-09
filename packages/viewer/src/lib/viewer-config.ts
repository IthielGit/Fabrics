export type ViewerConfig = {
  assetsBaseUrl?: string
  storageUrl?: string
  /** Base URL for interaction and UI sound files, resolved when played or preloaded. */
  sfxBaseUrl?: string
  /** Base URL for the viewer UI's icons (`viewer/ui`), resolved per render. */
  iconsBaseUrl?: string
  decoders?: {
    dracoPath?: string
    basisPath?: string
  }
}

/**
 * Origine des fichiers de l'éditeur (objets, matières, sons, icônes) : le site lui-même, qui les sert
 * depuis `public/` (M24 bis, U10 : plus aucun chargement depuis le serveur de l'éditeur d'origine).
 */
export function assetsOrigin(): string {
  return typeof location !== 'undefined' && location.origin !== 'null' ? location.origin : 'http://localhost'
}

let config: ViewerConfig = {}

/** Configure the page's viewer runtime before hydrating or loading assets. */
export function configureViewer(options: ViewerConfig): void {
  config = { ...options, decoders: { ...options.decoders } }
}

/** Resolve at use time so browser hosts need neither Next nor a process polyfill. */
export function getViewerConfig() {
  return {
    assetsBaseUrl: config.assetsBaseUrl ?? assetsOrigin(),
    storageUrl:
      config.storageUrl ??
      (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_SUPABASE_URL : undefined),
    sfxBaseUrl: config.sfxBaseUrl ?? `${assetsOrigin()}/audios/sfx`,
    iconsBaseUrl: config.iconsBaseUrl ?? `${assetsOrigin()}/icons`,
    decoders: {
      dracoPath:
        config.decoders?.dracoPath ?? 'https://www.gstatic.com/draco/versioned/decoders/1.5.5/',
      basisPath:
        config.decoders?.basisPath ??
        'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/basis/',
    },
  }
}
