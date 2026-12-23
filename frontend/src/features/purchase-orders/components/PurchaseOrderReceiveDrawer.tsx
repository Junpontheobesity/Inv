import { useState } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/shared/StatusBadge'
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DrawerContent,
} from '@/components/ui/dialog'
import { isIdempotencyConflict } from '@/features/stock/errorMapper'
import { useReceiveStock } from '@/features/stock/hooks'
import { useRequestKey } from '@/features/stock/useRequestKey'
import { ApiError } from '@/lib/apiClient'
import type { PurchaseOrder, PurchaseOrderLine } from '../types'
import { PurchaseOrderReceiveForm } from './PurchaseOrderReceiveForm'

interface PurchaseOrderReceiveDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  purchaseOrder: PurchaseOrder
  outstandingLines: PurchaseOrderLine[]
  canCancelRemainder?: boolean
  onRequestCancelRemainder?: () => void
  onRefetchPurchaseOrder?: () => void
}

export function PurchaseOrderReceiveDrawer({
  open,
  onOpenChange,
  purchaseOrder,
  outstandingLines,
  canCancelRemainder = false,
  onRequestCancelRemainder,
  onRefetchPurchaseOrder,
}: PurchaseOrderReceiveDrawerProps) {
  const receive = useReceiveStock()
  const { requestKey, regenerateRequestKey } = useRequestKey()
  const [hadIdempotencyConflict, setHadIdempotencyConflict] = useState(false)
  const [formResetCount, setFormResetCount] = useState(0)

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && hadIdempotencyConflict) {
      setHadIdempotencyConflict(false)
      regenerateRequestKey()
      setFormResetCount((count) => count + 1)
      onRefetchPurchaseOrder?.()
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DrawerContent>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>
                Receive <span className="font-mono">{purchaseOrder.po_number}</span>
              </DialogTitle>
              <StatusBadge status={purchaseOrder.status} showDot />
            </div>
            <DialogDescription>
              Post a partial or full stock receipt against outstanding lines.
            </DialogDescription>
          </DialogHeader>
          <button
            type="button"
            aria-label="Close receive drawer"
            onClick={() => handleOpenChange(false)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-secondary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <PurchaseOrderReceiveForm
            key={formResetCount}
            layout="drawer"
            outstandingLines={outstandingLines}
            receivePending={receive.isPending}
            onCancelRemainder={
              canCancelRemainder && onRequestCancelRemainder
                ? () => {
                    handleOpenChange(false)
                    onRequestCancelRemainder()
                  }
                : undefined
            }
            onSubmit={async (lines) => {
              try {
                await receive.mutateAsync({
                  po: purchaseOrder.id,
                  request_key: requestKey,
                  lines,
                })
              } catch (error) {
                setHadIdempotencyConflict(
                  error instanceof ApiError && isIdempotencyConflict(error),
                )
                throw error
              }
              setHadIdempotencyConflict(false)
              regenerateRequestKey()
              toast.success('Stock received.')
              onOpenChange(false)
            }}
          />
        </div>
      </DrawerContent>
    </Dialog>
  )
}
