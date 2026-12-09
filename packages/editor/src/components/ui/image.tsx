import type { CSSProperties, ImgHTMLAttributes } from 'react'

/**
 * Image de l'éditeur : un simple `<img>`, chargé à la demande. Fabrics n'a pas de serveur
 * d'images ; l'image est affichée telle quelle depuis son adresse.
 */
type StaticImage = { src: string; width?: number; height?: number }

export interface ImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'height'> {
  src: string | StaticImage
  width?: number | string
  height?: number | string
  /** L'image remplit son parent (positionné). */
  fill?: boolean
  /** Chargée tout de suite plutôt qu'à l'approche de l'écran. */
  priority?: boolean
}

const FILL_STYLE: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' }

export function Image({ src, width, height, fill, style, loading, priority, ...rest }: ImageProps) {
  const url = typeof src === 'string' ? src : src.src
  const w = width ?? (typeof src === 'string' ? undefined : src.width)
  const h = height ?? (typeof src === 'string' ? undefined : src.height)
  return (
    <img
      {...rest}
      src={url}
      width={fill ? undefined : w}
      height={fill ? undefined : h}
      loading={loading ?? (priority ? 'eager' : 'lazy')}
      decoding="async"
      style={fill ? { ...FILL_STYLE, ...style } : style}
    />
  )
}

export default Image
