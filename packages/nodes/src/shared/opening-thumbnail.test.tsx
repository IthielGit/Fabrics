import { DOOR_STYLES, WINDOW_STYLE_CHOICES } from '@fabrics/core/building'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { doorTypeOptions } from '../door/placement'
import { windowTypeOptions } from '../window/placement'
import { DoorStyleThumbnail, DoorTypeThumbnail, WindowThumbnail } from './opening-thumbnail'

test('each opening choice has a distinct decorative elevation', () => {
  const thumbnails = [
    ...doorTypeOptions.map(({ value }) => <DoorTypeThumbnail key={value} type={value} />),
    <DoorTypeThumbnail key="sectional" type="garage-sectional" />,
    <DoorTypeThumbnail key="rollup" type="garage-rollup" />,
    <DoorTypeThumbnail key="tiltup" type="garage-tiltup" />,
    ...DOOR_STYLES.map((style) => <DoorStyleThumbnail key={style} style={style} />),
    ...windowTypeOptions.map(({ value }) => <WindowThumbnail key={value} type={value} />),
    ...WINDOW_STYLE_CHOICES.map((style) => <WindowThumbnail key={style} style={style} />),
  ].map((element) => renderToStaticMarkup(element))

  expect(new Set(thumbnails).size).toBe(40)
  for (const svg of thumbnails) {
    expect(svg).toContain('<svg aria-hidden="true"')
    expect(svg).not.toMatch(/NaN|undefined|Infinity/)
  }
})
