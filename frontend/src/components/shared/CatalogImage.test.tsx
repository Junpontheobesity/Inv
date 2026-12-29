import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/lib/apiClient', () => ({
  apiClient: { get: mocks.get },
}))

import { CatalogImage } from './CatalogImage'

describe('CatalogImage', () => {
  beforeEach(() => {
    mocks.get.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders a placeholder without fetching when hasImage is false even if imageUrl is set', () => {
    render(
      <CatalogImage
        hasImage={false}
        imageUrl="/products/1/image/"
        alt="Wireless Mouse"
      />,
    )

    expect(
      screen.getByRole('img', { name: 'Wireless Mouse image placeholder' }),
    ).toBeInTheDocument()
    expect(mocks.get).not.toHaveBeenCalled()
  })

  it('fetches and renders the image when hasImage is true', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:catalog-img')
    const revokeObjectURL = vi.fn()
    const NativeURL = URL
    vi.stubGlobal(
      'URL',
      Object.assign(class extends NativeURL {}, {
        createObjectURL,
        revokeObjectURL,
      }),
    )
    mocks.get.mockResolvedValue({ data: new Blob() })

    render(
      <CatalogImage
        hasImage
        imageUrl="/products/1/image/"
        alt="Wireless Mouse"
      />,
    )

    const img = await screen.findByRole('img', { name: 'Wireless Mouse' })
    expect(img).toHaveAttribute('src', 'blob:catalog-img')
    expect(mocks.get).toHaveBeenCalledWith('/products/1/image/', {
      responseType: 'blob',
      signal: expect.any(AbortSignal),
    })
  })

  it('aborts the pending image request on unmount', () => {
    mocks.get.mockReturnValue(new Promise(() => undefined))

    const { unmount } = render(
      <CatalogImage
        hasImage
        imageUrl="/products/1/image/"
        alt="Wireless Mouse"
      />,
    )

    const options = mocks.get.mock.calls[0]?.[1] as { signal: AbortSignal }
    expect(options.signal.aborted).toBe(false)
    unmount()
    expect(options.signal.aborted).toBe(true)
  })
})
