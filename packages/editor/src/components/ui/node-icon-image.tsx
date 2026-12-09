'use client'

import { ARTIFACT_URL_PREFIX, resolveArtifactUrl } from '@fabrics/core'
import { Image, type ImageProps } from './image'

/**
 * A node's icon or thumbnail. A scripted object's thumbnail is an
 * `artifact://` image: it resolves through the project's artifact store.
 */
export function NodeIconImage({ src, ...props }: Omit<ImageProps, 'src'> & { src: string }) {
  if (!src.startsWith(ARTIFACT_URL_PREFIX)) return <Image src={src} {...props} />
  const url = resolveArtifactUrl(src)
  return url ? <Image src={url} {...props} /> : null
}
