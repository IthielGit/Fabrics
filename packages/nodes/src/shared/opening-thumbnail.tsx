import type { DoorNode, WindowNode } from '@fabrics/core'
import { type DoorStyle, getWindowStyleOverrides, type WindowStyle } from '@fabrics/core/building'
import type { ReactNode } from 'react'

// Elevations in a 64 × 48 frame. The button supplies the accessible name and ink colour.
function Frame({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width="64"
      height="48"
      viewBox="0 0 64 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  )
}

const doorTypes: Record<DoorNode['doorType'], string> = {
  hinged: 'M20 45V3H44V45 M20 3L36 9V45H20Z M31 26H34',
  double: 'M11 45V3H53V45Z M32 3V45 M26 25H29 M35 25H38',
  french: 'M11 45V3H53V45Z M32 3V45 M15 7H28V37H15Z M36 7H49V37H36Z M15 17H28 M15 27H28 M36 17H49 M36 27H49',
  folding: 'M10 45V3H54V45 M10 3L20 9L27 3V39L20 45L10 39Z M20 9V45 M54 3L44 9L37 3V39L44 45L54 39Z M44 9V45',
  pocket: 'M3 45V4H29V45Z M29 4H52V45 M29 7H40V45H29 M37 25H18 M23 20L18 25L23 30',
  barn: 'M4 7H60 M14 3V10 M30 3V10 M10 10H34V45H10Z M10 10L34 45 M10 45L34 10 M34 10H51V45',
  sliding: 'M9 45V3H55V45Z M30 3V45 M34 3V45 M16 24H26L22 20 M26 24L22 28 M48 24H38L42 20 M38 24L42 28',
  'garage-sectional': 'M5 44V6H59V44Z M5 15H59 M5 25H59 M5 35H59 M12 10H20 M28 10H36 M44 10H52',
  'garage-rollup': 'M5 44V6H59V44 M5 13H59 M8 13V37H56V13 M8 17H56 M8 21H56 M8 25H56 M8 29H56 M8 33H56',
  'garage-tiltup': 'M9 44V6H55V44 M9 6L3 26H61L55 6 M9 37L17 26 M55 37L47 26 M28 22H36',
}

const doorStyles: Record<DoorStyle, string> = {
  panel: 'M25 7H39V19H25Z M25 23H39V41H25Z',
  glass: 'M24 6H40V42H24Z',
  modern: '',
  'paneled-glass': 'M25 7H39V25H25Z M25 29H39V41H25Z',
  french: 'M24 7H40V41H24Z M32 7V41',
  shaker: 'M25 7H39V41H25Z',
  'six-panel': 'M25 7H31V17H25Z M33 7H39V17H33Z M25 19H31V29H25Z M33 19H39V29H33Z M25 31H31V41H25Z M33 31H39V41H33Z',
  craftsman: 'M25 7H39V14H25Z M25 16H39V23H25Z M25 25H39V32H25Z M25 34H39V41H25Z',
  'half-louvered': 'M25 7H39 M25 10H39 M25 13H39 M25 16H39 M25 19H39 M25 22H39 M25 26H39V41H25Z',
  barn: 'M24 6H40V42H24Z M27 9H37V39H27Z',
}

export function DoorTypeThumbnail({ type }: { type: DoorNode['doorType'] }) {
  return <Frame><path d={doorTypes[type]} fill="#d59755" fillOpacity=".24" /></Frame>
}

export function DoorStyleThumbnail({ style }: { style: DoorStyle }) {
  const glass = style === 'glass' || style === 'paneled-glass' || style === 'french'
  return (
    <Frame>
      <rect x="20" y="3" width="24" height="42" fill="#d59755" fillOpacity=".32" />
      {glass && <rect x="25" y="7" width="14" height={style === 'paneled-glass' ? 18 : 34} fill="#87caec" stroke="none" />}
      {doorStyles[style] && <path d={doorStyles[style]} strokeWidth="1.2" />}
      {glass && <path d="M27 16L30 12 M27 20L30 16" stroke="white" strokeWidth="1.2" />}
      <path d="M40 26H42" strokeWidth="2.5" />
    </Frame>
  )
}

const windowTypes: Record<WindowNode['windowType'], string> = {
  fixed: 'M23 26L32 17 M30 29L39 20',
  sliding: 'M31 7V41 M34 7V41 M14 24H26L22 20 M26 24L22 28 M50 24H39L43 20 M39 24L43 28',
  casement: 'M32 7V41 M10 7L30 24L10 41 M54 7L34 24L54 41',
  awning: 'M10 7L32 41L54 7',
  hopper: 'M10 41L32 7L54 41',
  'tilt-turn': 'M10 41L32 7L54 41 M10 7L54 24L10 41',
  'single-hung': 'M10 24H54 M32 37V28L28 32 M32 28L36 32',
  'double-hung': 'M10 24H54 M32 37V28L28 32 M32 28L36 32 M32 11V20L28 16 M32 20L36 16',
  bay: 'M5 10L19 5H45L59 10V37L45 43H19L5 37Z M19 5V43 M45 5V43',
  bow: 'M5 11Q32 -2 59 11V37Q32 50 5 37Z M15 7V41 M26 5V43 M38 5V43 M49 7V41',
  louvered: 'M10 13H54 M10 19H54 M10 25H54 M10 31H54 M10 37H54',
}

export function WindowThumbnail(props: { type: WindowNode['windowType'] } | { style: WindowStyle }) {
  const type = 'type' in props ? props.type : undefined
  const { columnRatios = [], rowRatios = [] } =
    'style' in props ? getWindowStyleOverrides(props.style) : {}
  const curved = type === 'bay' || type === 'bow'
  return (
    <Frame>
      {!curved && (
        <g fill="#69bce8" fillOpacity=".28">
          <rect x="7" y="4" width="50" height="40" />
          <rect x="10" y="7" width="44" height="34" />
        </g>
      )}
      {type && <path d={windowTypes[type]} fill={curved ? '#69bce8' : 'none'} fillOpacity=".42" />}
      {columnRatios.slice(1).map((_, i) => (
        <path key={i} d={`M${10 + (44 * (i + 1)) / columnRatios.length} 7V41`} />
      ))}
      {rowRatios.slice(1).map((_, i) => (
        <path key={i} d={`M10 ${7 + 34 * rowRatios.slice(0, i + 1).reduce((a, b) => a + b)}H54`} />
      ))}
    </Frame>
  )
}
