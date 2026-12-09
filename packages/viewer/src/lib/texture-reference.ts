import type * as THREE from 'three'
import { getViewerConfig } from './viewer-config'

export type FabricsTextureMap =
  | 'basecolor'
  | 'normal'
  | 'roughness'
  | 'metalness'
  | 'height'
  | 'other'

export type FabricsTextureColorSpace = 'srgb' | 'linear'

type FabricsTextureRefBase = {
  v: 1
  src: string
  map: FabricsTextureMap
  colorSpace: FabricsTextureColorSpace
}

export type FabricsTextureRef =
  | (FabricsTextureRefBase & {
      kind: 'library-material' | 'app-material' | 'project-asset'
    })
  | (FabricsTextureRefBase & {
      kind: 'item-glb'
      imageIndex: number
    })

const STORAGE_BUCKET_BY_KIND = {
  'library-material': 'materials',
  'item-glb': 'items',
  'project-asset': 'project-assets',
} as const

// Keyed by the URL it was read from, so a texture stamped before the env is set never pins a
// null origin for the rest of the process.
let cachedStorageOrigin: { url: string | undefined; origin: string | null } | undefined
function fabricsStorageOrigin(): string | null {
  const url = getViewerConfig().storageUrl
  if (cachedStorageOrigin && cachedStorageOrigin.url === url) return cachedStorageOrigin.origin
  let origin: string | null = null
  try {
    origin = url ? new URL(url).origin : null
  } catch {}
  cachedStorageOrigin = { url, origin }
  return origin
}

/** Static catalog materials ship in the app's public dir and resolve through
 *  the assets CDN (`/material/{category}/{slug}/{slug}_{map}_{size}.ktx2`) —
 *  a server-known KTX2 source like the storage buckets, just app-hosted. */
function isAppMaterialUrl(src: string): boolean {
  try {
    const url = new URL(src)
    return (
      url.origin === new URL(getViewerConfig().assetsBaseUrl).origin &&
      url.pathname.startsWith('/material/')
    )
  } catch {
    return false
  }
}

const TEXTURE_MAPS = new Set<FabricsTextureMap>([
  'basecolor',
  'normal',
  'roughness',
  'metalness',
  'height',
  'other',
])

function isFabricsStorageUrl(src: string, kind: keyof typeof STORAGE_BUCKET_BY_KIND): boolean {
  const origin = fabricsStorageOrigin()
  if (!origin) return false
  try {
    const url = new URL(src)
    const bucket = STORAGE_BUCKET_BY_KIND[kind]
    return url.origin === origin && url.pathname.startsWith(`/storage/v1/object/public/${bucket}/`)
  } catch {
    return false
  }
}

export function textureMapForSlot(slot: string): FabricsTextureMap {
  switch (slot) {
    case 'map':
      return 'basecolor'
    case 'normalMap':
      return 'normal'
    case 'roughnessMap':
      return 'roughness'
    case 'metalnessMap':
      return 'metalness'
    case 'displacementMap':
    case 'bumpMap':
      return 'height'
    default:
      return 'other'
  }
}

function textureColorSpace(texture: THREE.Texture): FabricsTextureColorSpace {
  return texture.colorSpace === 'srgb' ? 'srgb' : 'linear'
}

export function stampFabricsTextureRef(
  texture: THREE.Texture,
  input:
    | {
        /** 'material' resolves to library-material (storage bucket) or
         *  app-material (static catalog on the assets CDN) by URL shape. */
        kind: 'material' | 'project-asset'
        src: string
        slot: string
      }
    | {
        kind: 'item-glb'
        src: string
        slot: string
        imageIndex: number
      },
): FabricsTextureRef | null {
  const base = {
    v: 1 as const,
    src: input.src,
    map: textureMapForSlot(input.slot),
    colorSpace: textureColorSpace(texture),
  }

  let ref: FabricsTextureRef
  if (input.kind === 'item-glb') {
    if (!isFabricsStorageUrl(input.src, 'item-glb')) return null
    if (!Number.isInteger(input.imageIndex) || input.imageIndex < 0) return null
    ref = { ...base, kind: 'item-glb', imageIndex: input.imageIndex }
  } else {
    const kind =
      input.kind === 'material'
        ? isFabricsStorageUrl(input.src, 'library-material')
          ? 'library-material'
          : isAppMaterialUrl(input.src)
            ? 'app-material'
            : null
        : isFabricsStorageUrl(input.src, 'project-asset')
          ? 'project-asset'
          : null
    if (!kind) return null
    ref = { ...base, kind }
  }
  texture.userData.fabricsTextureRef = ref
  return ref
}

export function getFabricsTextureRef(texture: THREE.Texture): FabricsTextureRef | null {
  const raw = texture.userData.fabricsTextureRef
  if (!raw || typeof raw !== 'object') return null

  const candidate = raw as Record<string, unknown>
  const kind = candidate.kind
  if (
    candidate.v !== 1 ||
    (kind !== 'library-material' &&
      kind !== 'app-material' &&
      kind !== 'item-glb' &&
      kind !== 'project-asset') ||
    typeof candidate.src !== 'string' ||
    !(kind === 'app-material'
      ? isAppMaterialUrl(candidate.src)
      : isFabricsStorageUrl(candidate.src, kind)) ||
    typeof candidate.map !== 'string' ||
    !TEXTURE_MAPS.has(candidate.map as FabricsTextureMap) ||
    (candidate.colorSpace !== 'srgb' && candidate.colorSpace !== 'linear')
  ) {
    return null
  }

  const base: FabricsTextureRefBase = {
    v: 1,
    src: candidate.src,
    map: candidate.map as FabricsTextureMap,
    colorSpace: candidate.colorSpace,
  }
  if (kind === 'item-glb') {
    if (!Number.isInteger(candidate.imageIndex) || (candidate.imageIndex as number) < 0) return null
    return { ...base, kind, imageIndex: candidate.imageIndex as number }
  }
  if (candidate.imageIndex !== undefined) return null
  return { ...base, kind }
}
