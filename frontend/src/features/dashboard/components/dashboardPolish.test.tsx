import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StatusBadge } from '@/components/shared/StatusBadge'
import type {
  DashboardCategoryValue,
  DashboardLowStockProduct,
  DashboardMovement,
  DashboardOpenPurchaseOrder,
  DashboardRecentActivity,
  DashboardSummary,
} from '../types'
import { DashboardKpiRow } from './DashboardKpiRow'
import {
  NeedsReorderTable,
  OpenPurchaseOrdersTable,
  RecentActivityTimeline,
} from './DashboardTables'
import { InventoryValueByCategoryChart } from './InventoryValueByCategoryChart'
import { getDisplayCategoryRows } from './inventoryValueChartUtils'
import {
  getMovementChartPoints,
  getYAxisMax,
  stockMovementChartConfig,
} from './stockMovementChartUtils'

describe('DashboardKpiRow', () => {
  const summary: DashboardSummary = {
    period_days: 30,
    stock_value: { cost: '142350.40', retail: '215800.90' },
    low_stock_count: 4,
    out_of_stock_count: 2,
    open_purchase_orders: { count: 2, outstanding_value: '18450.25' },
    losses: { amount: '0.00' },
    alert_counts: { out_of_stock: 2, overdue_purchase_orders: 0 },
  }

  it('uses whole-dollar commas, neutral borders, tabular sans, and omits the overdue progress bar', () => {
    const { container } = render(
      <MemoryRouter>
        <DashboardKpiRow data={summary} isLoading={false} isError={false} />
      </MemoryRouter>,
    )

    expect(screen.getByText('$142,350')).toBeInTheDocument()
    expect(screen.getByText('retail $215,801')).toBeInTheDocument()
    expect(screen.getByText('$18,450 outstanding')).toBeInTheDocument()
    expect(screen.getByText('0 of 2 overdue')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()

    const cards = container.querySelectorAll('article')
    expect(cards).toHaveLength(4)
    for (const card of cards) {
      expect(card).toHaveClass('border-border', 'shadow-xs')
      expect(card.className).not.toMatch(/border-t-/)
    }
    expect(screen.getByText('$142,350')).not.toHaveClass('font-mono')
    expect(screen.getByText('$142,350')).toHaveClass('tabular-nums')
  })
})

describe('InventoryValueByCategoryChart', () => {
  const categories: DashboardCategoryValue[] = [
    { category_id: 1, category_name: 'Laptops', value: '50000.00' },
    { category_id: 2, category_name: 'Phones', value: '30000.00' },
    { category_id: 3, category_name: 'Audio', value: '15000.00' },
    { category_id: 4, category_name: 'Monitors', value: '10000.00' },
    { category_id: 5, category_name: 'Tablets', value: '5000.00' },
    { category_id: 6, category_name: 'Cables', value: '2500.00' },
    { category_id: 7, category_name: 'Adapters', value: '1500.00' },
  ]

  it('collapses beyond top 5 into Other, omits duplicate total, uses one bar color, and toggles all', async () => {
    const user = userEvent.setup()

    const collapsed = getDisplayCategoryRows(categories, false)
    expect(collapsed).toHaveLength(6)
    expect(collapsed[5].category_name).toBe('Other')
    expect(collapsed[5].otherCount).toBe(2)
    expect(collapsed[5].value).toBe('4000.00')

    render(<InventoryValueByCategoryChart categories={categories} />)

    expect(screen.queryByText(/Total at unit cost/i)).toBeNull()
    expect(screen.getByText('Laptops')).toBeInTheDocument()
    expect(screen.getByText('$50,000.00')).toBeInTheDocument()
    expect(screen.getByText('Other (2)')).toBeInTheDocument()
    expect(screen.getByText('$4,000.00')).toBeInTheDocument()
    expect(screen.queryByText('Cables')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Show all (7)' }))
    expect(screen.getByText('Cables')).toBeInTheDocument()
    expect(screen.getByText('Adapters')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Show top 5' }),
    ).toBeInTheDocument()
  })
})

describe('Stock movement chart helpers', () => {
  it('uses green for received, slate for issued, and adds headroom above the tallest bar', () => {
    expect(stockMovementChartConfig.units_in.color).toBe('var(--color-in-stock)')
    expect(stockMovementChartConfig.units_out.color).toBe('#475569')
    expect(getYAxisMax(0)).toBe(4)
    expect(getYAxisMax(100)).toBeGreaterThan(100)
  })

  it('maps 90-day weekly API buckets directly into chart points', () => {
    const weekly90: DashboardMovement = {
      period_days: 90,
      bucket: 'week',
      buckets: [
        { week_start: '2026-01-05', units_in: 10, units_out: 5 },
        { week_start: '2026-01-12', units_in: 5, units_out: 1 },
      ],
    }

    const points = getMovementChartPoints(weekly90)
    expect(points).toHaveLength(2)
    expect(points[0]).toMatchObject({ units_in: 10, units_out: 5 })
    expect(points[1]).toMatchObject({ units_in: 5, units_out: 1 })
  })
})

describe('Dashboard tables & status badges', () => {
  it('removes Status column, uses one icon+text warning cue per row, keeps numbers neutral and SKU monospace', () => {
    const rows: DashboardLowStockProduct[] = [
      {
        product_id: 1,
        sku: 'SKU-OUT-1',
        name: 'USB-C Hub',
        quantity_on_hand: 0,
        reorder_level: 10,
        shortfall: 10,
        on_order: 0,
      },
      {
        product_id: 2,
        sku: 'SKU-LOW-2',
        name: 'HDMI Cable',
        quantity_on_hand: 3,
        reorder_level: 8,
        shortfall: 5,
        on_order: 12,
      },
    ]

    render(
      <MemoryRouter>
        <NeedsReorderTable rows={rows} role="storekeeper" />
      </MemoryRouter>,
    )

    const headers = screen
      .getAllByRole('columnheader')
      .map((header) => header.textContent?.trim())
    expect(headers).toEqual([
      'Product',
      'On hand / Reorder',
      'Shortfall',
      'On order',
      'Action',
    ])

    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    expect(screen.getByText('Low stock')).toBeInTheDocument()
    expect(screen.getByText('0 · not ordered')).toBeInTheDocument()
    expect(screen.getByText('SKU-OUT-1')).toHaveClass('font-mono')

    const firstRow = screen.getAllByRole('row')[1]
    const cells = within(firstRow).getAllByRole('cell')
    expect(cells[2]).toHaveClass('text-foreground')
    expect(cells[2]).not.toHaveClass('font-mono')
  })

  it('formats Open PO values with commas and suppresses redundant dots on icon-bearing status badges', () => {
    const orders: DashboardOpenPurchaseOrder[] = [
      {
        id: 10,
        po_number: 'PO-00010',
        status: 'ORDERED',
        supplier_name: 'TechSource',
        expected_date: '2026-12-30',
        is_overdue: false,
        outstanding_quantity: 25,
        outstanding_value: '12450.50',
      },
    ]

    const { container } = render(
      <MemoryRouter>
        <OpenPurchaseOrdersTable rows={orders} />
        <StatusBadge status="PARTIALLY_RECEIVED" showDot />
      </MemoryRouter>,
    )

    expect(screen.getByText('$12,450.50')).toBeInTheDocument()
    expect(screen.getByText('PO-00010')).toHaveClass('font-mono')
    expect(screen.getByText('$12,450.50')).not.toHaveClass('font-mono')
    // No bullet dot span rendered next to an icon-bearing status badge.
    expect(container.querySelector('.rounded-full.bg-current')).toBeNull()
  })

  it('keeps RecentActivityTimeline doc numbers monospace and counts tabular sans', () => {
    const activity: DashboardRecentActivity[] = [
      {
        id: 5,
        doc_number: 'REC-00005',
        doc_type: 'RECEIPT',
        reason_code: null,
        product_name: 'USB-C Hub',
        units: 24,
        created_by: 'admin',
        created_at: '2026-12-24T10:00:00Z',
      },
    ]

    render(
      <MemoryRouter>
        <RecentActivityTimeline rows={activity} />
      </MemoryRouter>,
    )

    expect(screen.getByText('REC-00005')).toHaveClass('font-mono')
    const delta = screen.getByText('+24')
    expect(delta).toHaveClass('tabular-nums')
    expect(delta).not.toHaveClass('font-mono')
  })
})
