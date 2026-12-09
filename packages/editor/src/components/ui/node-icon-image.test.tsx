import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { NodeIconImage } from './node-icon-image'

describe('NodeIconImage', () => {
  test('renders a remote image straight from its URL', () => {
    const src = 'https://prod.supabase.co/storage/v1/object/public/items/thumb.webp'
    const html = renderToStaticMarkup(<NodeIconImage alt="" height={16} src={src} width={16} />)
    expect(html).toContain(`src="${src}"`)
    expect(html).toContain('loading="lazy"')
  })

  test('renders a site-relative icon as is', () => {
    const html = renderToStaticMarkup(<NodeIconImage alt="" height={16} src="/icons/item.png" width={16} />)
    expect(html).toContain('src="/icons/item.png"')
  })
})
