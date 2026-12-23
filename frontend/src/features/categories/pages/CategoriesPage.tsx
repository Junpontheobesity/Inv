import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus } from 'lucide-react'
import { CatalogImage } from '@/components/shared/CatalogImage'
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/useAuth'
import type { Category } from '../types'
import { useCategories } from '../hooks'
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
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] =
    useState<Category | null>(null)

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
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-label={`Edit ${category.name}`}
                  title={`Edit ${category.name}`}
                  onClick={() => openEdit(category)}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Pencil aria-hidden="true" className="size-3.5" />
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
        <CategoryDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          category={selectedCategory}
        />
      )}
    </section>
  )
}
