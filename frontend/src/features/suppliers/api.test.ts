import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/apiClient', () => ({
  apiClient: {
    get: mocks.get,
    post: mocks.post,
    patch: mocks.patch,
    delete: mocks.delete,
  },
}))

import {
  createSupplier,
  deleteSupplier,
  getAllSuppliers,
  getSuppliers,
  updateSupplier,
} from './api'
import type { SupplierInput } from './types'

describe('suppliers API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists, creates, and patches suppliers', async () => {
    mocks.get.mockResolvedValue({
      data: { count: 1, next: null, previous: null, results: [] },
    })
    mocks.post.mockResolvedValue({ data: { id: 8, name: 'Vendor' } })
    mocks.patch.mockResolvedValue({ data: { id: 8, is_active: false } })

    await getSuppliers({ is_active: true, page: 1 })
    await createSupplier({ name: 'Vendor' })
    await updateSupplier(8, { is_active: false })

    expect(mocks.get).toHaveBeenCalledWith('/suppliers/', {
      params: { is_active: true, page: 1 },
    })
  })

  it('uses multipart for supplier image upload and clear', async () => {
    mocks.post.mockResolvedValue({ data: { id: 8, has_image: true } })
    mocks.patch.mockResolvedValue({ data: { id: 8, has_image: false } })
    const image = new File([new Uint8Array([255, 216, 255])], 'supplier.jpg', {
      type: 'image/jpeg',
    })

    await createSupplier({
      name: 'Vendor',
      image,
    } as SupplierInput & { image: File })
    await updateSupplier(8, {
      clear_image: true,
    } as unknown as Parameters<typeof updateSupplier>[1])

    expect(mocks.post.mock.calls[0][1]).toBeInstanceOf(FormData)
    expect(mocks.patch.mock.calls[0][1]).toBeInstanceOf(FormData)
    expect(mocks.patch.mock.calls[0][1].get('clear_image')).toBe('true')
  })

  it('fetches every page of suppliers in getAllSuppliers', async () => {
    mocks.get
      .mockResolvedValueOnce({
        data: {
          count: 102,
          next: '/suppliers/?page=2&page_size=100',
          previous: null,
          results: [{ id: 8, name: 'Page One Vendor', is_active: true }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          count: 102,
          next: null,
          previous: '/suppliers/?page=1&page_size=100',
          results: [{ id: 142, name: 'Page Two Vendor', is_active: true }],
        },
      })

    const all = await getAllSuppliers({ is_active: true })

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/suppliers/', {
      params: { is_active: true, page: 1, page_size: 100 },
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/suppliers/', {
      params: { is_active: true, page: 2, page_size: 100 },
    })
    expect(all.map((supplier) => supplier.id)).toEqual([8, 142])
  })

  it('deletes a supplier', async () => {
    mocks.delete.mockResolvedValue({ data: undefined })

    await deleteSupplier(8)

    expect(mocks.delete).toHaveBeenCalledWith('/suppliers/8/')
  })
})
