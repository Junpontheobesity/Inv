import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, PowerOff, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { FilterBar } from '@/components/shared/FilterBar'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/useAuth'
import { cn } from '@/lib/utils'
import type { Supplier } from '../types'
import { useSuppliers, useUpdateSupplier } from '../hooks'
import { SupplierDialog } from '../components/SupplierDialog'

function SupplierRowActions({
  supplier,
  onEdit,
}: {
  supplier: Supplier
  onEdit: (supplier: Supplier) => void
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const updateSupplier = useUpdateSupplier(supplier.id)
  const nextActiveState = !supplier.is_active
  const action = nextActiveState ? 'Reactivate' : 'Deactivate'

  async function confirmStatusChange() {
    try {
      await updateSupplier.mutateAsync({ is_active: nextActiveState })
      setDialogOpen(false)
      toast.success(
        `${supplier.name} ${nextActiveState ? 'reactivated' : 'deactivated'}.`,
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not ${action.toLowerCase()} ${supplier.name}.`,
      )
    }
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        aria-label={`Edit ${supplier.name}`}
        title={`Edit ${supplier.name}`}
        onClick={() => onEdit(supplier)}
        className="inline-flex size-8 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Pencil aria-hidden="true" className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={`${action} ${supplier.name}`}
        title={`${action} ${supplier.name}`}
        onClick={() => setDialogOpen(true)}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          nextActiveState
            ? 'border-in-stock-border bg-in-stock-bg text-in-stock hover:bg-in-stock-hover'
            : 'border-out-of-stock-border bg-out-of-stock-bg text-out-of-stock hover:bg-out-of-stock-hover',
        )}
      >
        {nextActiveState ? (
          <RotateCcw aria-hidden="true" className="size-3.5" />
        ) : (
          <PowerOff aria-hidden="true" className="size-3.5" />
        )}
      </button>
      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={() => void confirmStatusChange()}
        title={`${action} ${supplier.name}?`}
        description={`This will ${action.toLowerCase()} this supplier in the catalog.`}
        confirmLabel={action}
        destructive={!nextActiveState}
        confirmDisabled={updateSupplier.isPending}
      />
    </div>
  )
}

function parsePositivePage(value: string | null): number {
  const page = Number(value ?? '1')
  return Number.isInteger(page) && page > 0 ? page : 1
}

export function SuppliersPage() {
  const { role } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('is_active') ?? ''
  const isActive =
    status === 'true' ? true : status === 'false' ? false : undefined
  const page = parsePositivePage(searchParams.get('page'))
  const pageSize = 20
  const suppliers = useSuppliers({
    is_active: isActive,
    page,
    page_size: pageSize,
  })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedSupplier, setSelectedSupplier] =
    useState<Supplier | null>(null)

  function changePage(nextPage: number) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('page', String(nextPage))
        return next
      },
      { replace: true },
    )
  }

  function openCreate() {
    setSelectedSupplier(null)
    setDialogOpen(true)
  }

  function openEdit(supplier: Supplier) {
    setSelectedSupplier(supplier)
    setDialogOpen(true)
  }

  const columns: readonly DataTableColumn<Supplier>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (supplier) => (
        <div className="flex min-w-44 items-center gap-2.5">
          <CatalogImage
            size="sm"
            hasImage={supplier.has_image}
            imageUrl={supplier.has_image ? supplier.image_url : null}
            imageVersion={supplier.updated_at}
            alt={supplier.name}
          />
          <div className="min-w-0">
            <span className="block truncate font-semibold text-foreground">
              {supplier.name}
            </span>
            {supplier.address && (
              <span className="block truncate text-xs text-muted 2xl:hidden">
                {supplier.address}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'contact_person',
      header: 'Contact',
      cellClassName: 'whitespace-nowrap',
      cell: (supplier) => (
        <span className="text-secondary">{supplier.contact_person || '—'}</span>
      ),
    },
    {
      id: 'phone',
      header: 'Phone',
      cellClassName: 'whitespace-nowrap',
      cell: (supplier) => (
        <span className="font-mono text-xs tabular-nums text-secondary">
          {supplier.phone || '—'}
        </span>
      ),
    },
    {
      id: 'email',
      header: 'Email',
      cell: (supplier) => (
        <span className="block max-w-48 truncate text-secondary">
          {supplier.email || '—'}
        </span>
      ),
    },
    {
      id: 'address',
      header: 'Address',
      headerClassName: 'hidden 2xl:table-cell',
      cellClassName: 'hidden 2xl:table-cell',
      cell: (supplier) => (
        <span className="block max-w-xs break-words text-secondary">
          {supplier.address || '—'}
        </span>
      ),
    },
    {
      id: 'is_active',
      header: 'Status',
      cellClassName: 'whitespace-nowrap',
      cell: (supplier) => (
        <StatusBadge status={supplier.is_active ? 'Active' : 'Inactive'} />
      ),
    },
    ...(role === 'admin'
      ? [
          {
            id: 'actions',
            header: 'Actions',
            align: 'right' as const,
            stickyRight: true,
            cellClassName: 'whitespace-nowrap',
            cell: (supplier: Supplier) => (
              <SupplierRowActions supplier={supplier} onEdit={openEdit} />
            ),
          },
        ]
      : []),
  ]

  return (
    <section className="space-y-4">
      <PageHeader
        title="Suppliers"
        description="Approved vendors for purchase orders and stock receipts."
        actions={
          role === 'admin' ? (
            <Button size="sm" onClick={openCreate} className="h-9 px-3.5">
              <Plus aria-hidden="true" className="size-4" />
              New supplier
            </Button>
          ) : undefined
        }
      />

      <FilterBar
        showSearch={false}
        filters={[
          {
            key: 'is_active',
            label: 'Status',
            options: [
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ],
          },
        ]}
      />

      <DataTable
        compact
        columns={columns}
        rows={suppliers.data?.results ?? []}
        getRowId={(supplier) => supplier.id}
        page={page}
        pageSize={pageSize}
        total={suppliers.data?.count ?? 0}
        sort={null}
        onPageChange={changePage}
        onSortChange={() => undefined}
        isLoading={suppliers.isLoading}
        onRetry={() => void suppliers.refetch()}
        error={suppliers.error ? 'Suppliers could not be loaded.' : undefined}
        emptyMessage="No suppliers found."
      />
      {role === 'admin' && (
        <SupplierDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          supplier={selectedSupplier}
        />
      )}
    </section>
  )
}
