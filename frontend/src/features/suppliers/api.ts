import { apiClient } from '@/lib/apiClient'
import type {
  Supplier,
  SupplierInput,
  SupplierPage,
  SupplierUpdateInput,
} from './types'
import { buildCatalogFormData } from '@/features/catalogImage'

export interface SupplierListParams {
  is_active?: boolean
  page?: number
  page_size?: number
}

export async function getSuppliers(
  params: SupplierListParams = {},
): Promise<SupplierPage> {
  const query: Record<string, number | boolean> = {}
  if (params.is_active !== undefined) query.is_active = params.is_active
  if (params.page !== undefined) query.page = params.page
  if (params.page_size !== undefined) query.page_size = params.page_size
  const response = await apiClient.get<SupplierPage>('/suppliers/', {
    params: query,
  })
  return response.data
}

export async function getAllSuppliers(
  params: Pick<SupplierListParams, 'is_active'> = {},
): Promise<Supplier[]> {
  const results: Supplier[] = []
  let page = 1
  const maxPages = 50 // safety cap (5,000 suppliers) against malformed next links

  while (page <= maxPages) {
    const response = await getSuppliers({
      ...params,
      page,
      page_size: 100,
    })
    results.push(...response.results)
    if (!response.next || response.results.length === 0) break
    page += 1
  }

  return results
}

export async function getSupplier(id: number): Promise<Supplier> {
  const response = await apiClient.get<Supplier>(`/suppliers/${id}/`)
  return response.data
}

export async function createSupplier(
  input: SupplierInput,
): Promise<Supplier> {
  const response = await apiClient.post<Supplier>(
    '/suppliers/',
    buildCatalogFormData(input),
  )
  return response.data
}

export async function updateSupplier(
  id: number,
  input: SupplierUpdateInput,
): Promise<Supplier> {
  const response = await apiClient.patch<Supplier>(
    `/suppliers/${id}/`,
    buildCatalogFormData(input),
  )
  return response.data
}

export async function deleteSupplier(id: number): Promise<void> {
  await apiClient.delete(`/suppliers/${id}/`)
}
