import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SharkLogoMark } from './SharkLogoMark'

describe('SharkLogoMark', () => {
  it('renders the supplied currentColor paths as a decorative 24px viewBox mark', () => {
    const { container } = render(<SharkLogoMark />)
    const mark = container.querySelector('svg')

    expect(mark).not.toBeNull()
    if (!mark) throw new Error('Expected the SHARK logo SVG')

    expect(mark).toHaveAttribute('viewBox', '0 0 24 24')
    expect(mark).toHaveAttribute('fill', 'currentColor')
    expect(mark).toHaveAttribute('aria-hidden', 'true')
    expect(
      Array.from(mark.querySelectorAll('path')).map((path) =>
        path.getAttribute('d'),
      ),
    ).toEqual([
      'M5 2C12 5 17 10 19.5 16L4 16L7 12Z',
      'M2.5 18.5H20.4L22 22H2Z',
    ])
  })
})
