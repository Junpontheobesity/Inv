import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { dashboardKeys, productKeys, reportKeys } from '@/lib/queryKeys'
import type {
  ProductInput,
  ProductUpdateInput,
} from './types'
import {
  createProduct,
  getProduct,
  getProducts,
  getProductSerials,
  searchProducts,
  updateProduct,
  type ProductListParams,
  type ProductSerialListParams,
} from './api'

export { productKeys }

export function useProducts(params: ProductListParams) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: () => getProducts(params),
  })
}

export function useProduct(id: number) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: () => getProduct(id),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ProductInput) => createProduct(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
    },
  })
}

export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ProductUpdateInput) => updateProduct(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productKeys.lists() })
      void queryClient.invalidateQueries({
        queryKey: productKeys.detail(id),
      })
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      void queryClient.invalidateQueries({ queryKey: reportKeys.all })
    },
  })
}

export function useProductsByIds(productIds: readonly number[]) {
  return useQueries({
    queries: productIds.map((productId) => ({
      queryKey: productKeys.detail(productId),
      queryFn: () => getProduct(productId),
      enabled: Number.isInteger(productId) && productId > 0,
    })),
  })
}

export function useProductSearch(search: string, debounceMs = 250) {
  const normalizedSearch = search.trim()
  const [debouncedSearch, setDebouncedSearch] = useState(normalizedSearch)

  if (normalizedSearch === '' && debouncedSearch !== '') {
    setDebouncedSearch('')
  }

  useEffect(() => {
    if (normalizedSearch === '' || normalizedSearch === debouncedSearch) return
    const timer = window.setTimeout(() => {
      setDebouncedSearch(normalizedSearch)
    }, debounceMs)
    return () => window.clearTimeout(timer)
  }, [debounceMs, debouncedSearch, normalizedSearch])

  return useQuery({
    queryKey: productKeys.search(debouncedSearch),
    queryFn: () => searchProducts(debouncedSearch),
  })
}

export function useProductSerials(
  productId: number,
  params: ProductSerialListParams = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: productKeys.serialList(productId, params),
    queryFn: () => getProductSerials(productId, params),
    enabled:
      (options?.enabled ?? true) && Number.isInteger(productId) && productId > 0,
  })
}
