import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { CatalogDeleteDialog } from '@/components/shared/CatalogDeleteDialog'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/useAuth'
import { ApiError } from '@/lib/apiClient'
import type { Category } from '../types'
import { useCategories, useDeleteCategory } from '../hooks'
import { CategoryDialog } from '../components/CategoryDialog'

function parsePositivePage(value: string | null): number {
  const page = Number(value ?? '1')
  return Number.isInteger(page) && page > 0 ? page : 1
}

export function CategoriesPage() {
  const { role } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const page = parsePositivePage(searchParams.get('page'))
  const pageSize = 20
  const categories = useCategories({ page, page_size: pageSize })
  const deleteCategory = useDeleteCategory()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] =
    useState<Category | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)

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
    setSelectedCategory(null)
    setDialogOpen(true)
  }

  function openEdit(category: Category) {
    setSelectedCategory(category)
    setDialogOpen(true)
  }

  function openDelete(category: Category) {
    setDeleteTarget(category)
    setConflictMessage(null)
  }

  function closeDeleteDialog(open: boolean) {
    if (!open) {
      setDeleteTarget(null)
      setConflictMessage(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteCategory.isPending) return
    const target = deleteTarget
    const rowCount = categories.data?.results.length ?? 0
    try {
      await deleteCategory.mutateAsync(target.id)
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

  const columns: readonly DataTableColumn<Category>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (category) => (
        <div className="flex min-w-44 items-center gap-2.5">
          <CatalogImage
            size="sm"
            hasImage={category.has_image}
            imageUrl={category.has_image ? category.image_url : null}
            imageVersion={category.updated_at}
            alt={category.name}
          />
          <span className="font-semibold text-foreground">{category.name}</span>
        </div>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      cell: (category) => (
        <span className="block max-w-xl break-words text-secondary">
          {category.description || 'No description'}
        </span>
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
            cell: (category: Category) => (
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  aria-label={`Edit ${category.name}`}
                  title={`Edit ${category.name}`}
                  onClick={() => openEdit(category)}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Pencil aria-hidden="true" className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${category.name}`}
                  title={`Delete ${category.name}`}
                  onClick={() => openDelete(category)}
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
        title="Categories"
        description="Flat product groupings for catalog organization and reporting."
        actions={
          role === 'admin' ? (
            <Button size="sm" onClick={openCreate} className="h-9 px-3.5">
              <Plus aria-hidden="true" className="size-4" />
              New category
            </Button>
          ) : undefined
        }
      />
      <DataTable
        compact
        columns={columns}
        rows={categories.data?.results ?? []}
        getRowId={(category) => category.id}
        page={page}
        pageSize={pageSize}
        total={categories.data?.count ?? 0}
        sort={null}
        onPageChange={changePage}
        onSortChange={() => undefined}
        isLoading={categories.isLoading}
        onRetry={() => void categories.refetch()}
        error={
          categories.error ? 'Categories could not be loaded.' : undefined
        }
        emptyMessage="No categories found."
      />
      {role === 'admin' && (
        <>
          <CategoryDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            category={selectedCategory}
          />
          <CatalogDeleteDialog
            open={deleteTarget !== null}
            onOpenChange={closeDeleteDialog}
            entityLabel="category"
            recordName={deleteTarget?.name ?? ''}
            isDeleting={deleteCategory.isPending}
            onConfirmDelete={() => void confirmDelete()}
            conflictMessage={conflictMessage}
          />
        </>
      )}
    </section>
  )
}
