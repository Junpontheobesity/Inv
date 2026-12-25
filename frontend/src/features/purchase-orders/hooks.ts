import { dashboardKeys, purchaseOrderKeys, reportKeys } from '@/lib/queryKeys'
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrder,
  getPurchaseOrders,
  markPurchaseOrderOrdered,
  updatePurchaseOrder,
} from './api'
import type {
  PurchaseOrderInput,
  PurchaseOrderListParams,
  PurchaseOrderUpdateInput,
} from './types'

export { purchaseOrderKeys }

function invalidatePurchaseOrderData(queryClient: QueryClient, id?: number) {
  void queryClient.invalidateQueries({ queryKey: purchaseOrderKeys.lists() })
  if (id !== undefined) {
    void queryClient.invalidateQueries({
      queryKey: purchaseOrderKeys.detail(id),
    })
  }
  void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
  void queryClient.invalidateQueries({ queryKey: reportKeys.all })
}

export function usePurchaseOrders(params: PurchaseOrderListParams = {}) {
  return useQuery({
    queryKey: purchaseOrderKeys.list(params),
    queryFn: () => getPurchaseOrders(params),
  })
}

export function usePurchaseOrder(id: number) {
  return useQuery({
    queryKey: purchaseOrderKeys.detail(id),
    queryFn: () => getPurchaseOrder(id),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PurchaseOrderInput) => createPurchaseOrder(input),
    onSuccess: () => {
      invalidatePurchaseOrderData(queryClient)
    },
  })
}

export function useUpdatePurchaseOrder(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PurchaseOrderUpdateInput) =>
      updatePurchaseOrder(id, input),
    onSuccess: () => {
      invalidatePurchaseOrderData(queryClient, id)
    },
  })
}

export function useMarkPurchaseOrderOrdered(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => markPurchaseOrderOrdered(id),
    onSuccess: () => {
      invalidatePurchaseOrderData(queryClient, id)
    },
  })
}

export function useCancelPurchaseOrder(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => cancelPurchaseOrder(id),
    onSuccess: () => {
      invalidatePurchaseOrderData(queryClient, id)
    },
  })
}
