import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'

describe('DataTable', () => {
  it('uses the compact shared header height for sortable columns', () => {
    render(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            sortable: true,
            cell: (row: { name: string }) => row.name,
          },
        ]}
        rows={[{ name: 'SH-001' }]}
        getRowId={(row: { name: string }) => row.name}
        page={1}
        pageSize={20}
        total={1}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('button', { name: 'Sort by name' }),
    ).toHaveClass('min-h-10')
  })

  it('renders an accessible loading row while preserving pagination controls', () => {
    render(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: (row: { name: string }) => row.name,
          },
        ]}
        rows={[]}
        getRowId={(row: { name: string }) => row.name}
        page={1}
        pageSize={20}
        total={40}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
        isLoading
      />,
    )

    expect(screen.getByRole('status', { name: 'Loading results' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('supports row selection with descriptive accessible names', async () => {
    const user = userEvent.setup()
    const onSelectedRowIdsChange = vi.fn()

    render(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: (row: { id: number; name: string }) => row.name,
          },
        ]}
        rows={[
          { id: 1, name: 'SH-001' },
          { id: 2, name: 'SH-002' },
        ]}
        getRowId={(row: { id: number; name: string }) => row.id}
        getRowSelectionLabel={(row: { id: number; name: string }) =>
          `Select ${row.name}`
        }
        selectedRowIds={[]}
        onSelectedRowIdsChange={onSelectedRowIdsChange}
        page={1}
        pageSize={20}
        total={2}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('checkbox', { name: 'Select SH-001' }))

    expect(onSelectedRowIdsChange).toHaveBeenCalledWith([1])
  })

  it('supports checked and indeterminate select-all states', () => {
    const { rerender } = render(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: (row: { id: number; name: string }) => row.name,
          },
        ]}
        rows={[
          { id: 1, name: 'SH-001' },
          { id: 2, name: 'SH-002' },
        ]}
        getRowId={(row: { id: number; name: string }) => row.id}
        selectedRowIds={[1]}
        onSelectedRowIdsChange={vi.fn()}
        page={1}
        pageSize={20}
        total={2}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    const indeterminate = screen.getByRole('checkbox', {
      name: 'Select all rows',
    }) as HTMLInputElement
    expect(indeterminate.indeterminate).toBe(true)

    rerender(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: (row: { id: number; name: string }) => row.name,
          },
        ]}
        rows={[
          { id: 1, name: 'SH-001' },
          { id: 2, name: 'SH-002' },
        ]}
        getRowId={(row: { id: number; name: string }) => row.id}
        selectedRowIds={[1, 2]}
        onSelectedRowIdsChange={vi.fn()}
        page={1}
        pageSize={20}
        total={2}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    const checked = screen.getByRole('checkbox', {
      name: 'Select all rows',
    }) as HTMLInputElement
    expect(checked.checked).toBe(true)
    expect(checked.indeterminate).toBe(false)
  })

  it('excludes non-selectable rows from select-all', async () => {
    const user = userEvent.setup()
    const onSelectedRowIdsChange = vi.fn()

    render(
      <DataTable
        columns={[
          {
            id: 'name',
            header: 'Name',
            cell: (row: { id: number; name: string }) => row.name,
          },
        ]}
        rows={[
          { id: 1, name: 'SH-001' },
          { id: 2, name: 'SH-002' },
        ]}
        getRowId={(row: { id: number; name: string }) => row.id}
        isRowSelectable={(row: { id: number; name: string }) => row.id === 1}
        selectedRowIds={[]}
        onSelectedRowIdsChange={onSelectedRowIdsChange}
        page={1}
        pageSize={20}
        total={2}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    const rowCheckboxes = screen.getAllByRole('checkbox')
    expect(rowCheckboxes).toHaveLength(3)
    expect(rowCheckboxes[2]).toBeDisabled()

    await user.click(rowCheckboxes[0])

    expect(onSelectedRowIdsChange).toHaveBeenCalledWith([1])
  })

  it('applies stickyRight, responsive column classes, and compact cell padding when configured', () => {
    render(
      <DataTable
        compact
        columns={[
          {
            id: 'category',
            header: 'Category',
            headerClassName: 'hidden xl:table-cell',
            cellClassName: 'hidden xl:table-cell',
            cell: (row: { id: number; category: string }) => row.category,
          },
          {
            id: 'actions',
            header: 'Actions',
            align: 'right',
            stickyRight: true,
            cell: () => <button type="button">Edit</button>,
          },
        ]}
        rows={[{ id: 1, category: 'Audio' }]}
        getRowId={(row: { id: number }) => row.id}
        page={1}
        pageSize={20}
        total={1}
        sort={null}
        onPageChange={vi.fn()}
        onSortChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('columnheader', { name: 'Category' })).toHaveClass(
      'hidden',
      'xl:table-cell',
      'px-3',
    )
    expect(screen.getByRole('cell', { name: 'Audio' })).toHaveClass(
      'hidden',
      'xl:table-cell',
      'px-3',
      'py-2',
    )
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveClass(
      'sticky',
      'right-0',
      'bg-surface-subtle',
    )
    expect(screen.getByRole('button', { name: 'Edit' }).closest('td')).toHaveClass(
      'sticky',
      'right-0',
      'bg-surface',
      'group-hover/row:bg-surface-subtle',
      'px-3',
      'py-2',
    )
  })
})
