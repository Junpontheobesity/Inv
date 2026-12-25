import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { CatalogDeleteDialog } from '@/components/shared/CatalogDeleteDialog'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { FilterBar } from '@/components/shared/FilterBar'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/useAuth'
import { ApiError } from '@/lib/apiClient'
import type { Supplier } from '../types'
import { useDeleteSupplier, useSuppliers, useUpdateSupplier } from '../hooks'
import { SupplierDialog } from '../components/SupplierDialog'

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
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)
  const deleteSupplier = useDeleteSupplier()
  const updateSupplier = useUpdateSupplier(deleteTarget?.id ?? 0)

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

  function openDelete(supplier: Supplier) {
    setDeleteTarget(supplier)
    setConflictMessage(null)
  }

  function closeDeleteDialog(open: boolean) {
    if (!open) {
      setDeleteTarget(null)
      setConflictMessage(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteSupplier.isPending) return
    const target = deleteTarget
    const rowCount = suppliers.data?.results.length ?? 0
    try {
      await deleteSupplier.mutateAsync(target.id)
      closeDeleteDialog(false)
      if (page > 1 && rowCount === 1) {
        changePage(page - 1)
      }
      toast.success(`${target.name} deleted.`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflictMessage(error.message)
      } else {
        closeDeleteDialog(false)
        toast.error(
          error instanceof Error
            ? error.message
            : `Could not delete ${target.name}.`,
        )
      }
    }
  }

  async function handleDeactivate() {
    if (!deleteTarget || !deleteTarget.is_active || updateSupplier.isPending) {
      return
    }
    const target = deleteTarget
    try {
      await updateSupplier.mutateAsync({ is_active: false })
      closeDeleteDialog(false)
      toast.success(`${target.name} deactivated.`)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not deactivate ${target.name}.`,
      )
    }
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
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  aria-label={`Edit ${supplier.name}`}
                  title={`Edit ${supplier.name}`}
                  onClick={() => openEdit(supplier)}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Pencil aria-hidden="true" className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${supplier.name}`}
                  title={`Delete ${supplier.name}`}
                  onClick={() => openDelete(supplier)}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-out-of-stock-border bg-out-of-stock-bg text-out-of-stock transition-colors hover:bg-out-of-stock-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </button>
              </div>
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
        <>
          <SupplierDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            supplier={selectedSupplier}
          />
          <CatalogDeleteDialog
            open={deleteTarget !== null}
            onOpenChange={closeDeleteDialog}
            entityLabel="supplier"
            recordName={deleteTarget?.name ?? ''}
            isDeleting={deleteSupplier.isPending}
            onConfirmDelete={() => void confirmDelete()}
            conflictMessage={conflictMessage}
            onDeactivate={
              deleteTarget?.is_active ? () => void handleDeactivate() : undefined
            }
            isDeactivating={updateSupplier.isPending}
          />
        </>
      )}
    </section>
  )
}
