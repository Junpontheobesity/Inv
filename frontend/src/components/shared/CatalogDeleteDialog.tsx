import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Spinner } from '@/components/shared/Spinner'

interface CatalogDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityLabel: 'category' | 'supplier'
  recordName: string
  isDeleting: boolean
  onConfirmDelete: () => void
  conflictMessage: string | null
  onDeactivate?: () => void
  isDeactivating?: boolean
}

export function CatalogDeleteDialog({
  open,
  onOpenChange,
  entityLabel,
  recordName,
  isDeleting,
  onConfirmDelete,
  conflictMessage,
  onDeactivate,
  isDeactivating = false,
}: CatalogDeleteDialogProps) {
  if (!conflictMessage) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        onConfirm={onConfirmDelete}
        title={`Delete ${recordName}?`}
        description={`This permanently removes this ${entityLabel}. This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        confirmDisabled={isDeleting}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cannot delete {recordName}</DialogTitle>
          <DialogDescription>{conflictMessage}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {onDeactivate && (
            <Button
              variant="default"
              onClick={onDeactivate}
              disabled={isDeactivating}
              aria-busy={isDeactivating || undefined}
              aria-label={
                isDeactivating ? 'Deactivate instead in progress' : undefined
              }
              className="w-full whitespace-nowrap sm:w-auto sm:min-w-44"
            >
              {isDeactivating ? (
                <span
                  role="status"
                  aria-label="Deactivate instead in progress"
                  className="inline-flex items-center gap-2"
                >
                  <Spinner decorative className="size-4 text-white" />
                  <span>Deactivate instead</span>
                </span>
              ) : (
                'Deactivate instead'
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
