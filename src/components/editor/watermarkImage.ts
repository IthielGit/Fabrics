import { watermarkPixelSize } from '../../features/export/watermark'

/**
 * Lit un logo choisi par l'utilisateur et le rend en PNG (data URL), son côté le plus long ramené à
 * 1 000 pixels (M24 sexies) : le projet reste léger, et un SVG devient une image que jsPDF sait poser.
 * La transparence du logo est gardée.
 */
export function readWatermarkImage(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new window.Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      try {
        const size = watermarkPixelSize(image.naturalWidth, image.naturalHeight)
        const canvas = document.createElement('canvas')
        canvas.width = size.width
        canvas.height = size.height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('canvas')
        context.drawImage(image, 0, 0, size.width, size.height)
        resolve(canvas.toDataURL('image/png'))
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image illisible'))
    }
    image.src = url
  })
}
