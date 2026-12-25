import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LineItemsEditor } from '@/components/shared/LineItemsEditor'
import { AdjustLineRow } from './AdjustLineRow'
import { IssueLineRow } from './IssueLineRow'

vi.mock('@/components/shared/ProductPicker', () => ({
  ProductPicker: () => <button type="button">Select a product</button>,
}))

function expectAlignedRow(groupName: string, removeName: string) {
  expect(screen.getByRole('group', { name: groupName })).toHaveClass(
    'sm:items-start',
  )
  expect(screen.getByRole('button', { name: removeName })).toHaveClass(
    'sm:mt-5.5',
  )
}

describe('line item validation alignment', () => {
  it('keeps issue controls and Remove aligned when quantity validation appears', () => {
    render(
      <IssueLineRow
        index={0}
        product={null}
        quantity={0}
        serials={[]}
        products={[]}
        search=""
        isLoading={false}
        error={null}
        disabled={false}
        quantityError="Quantity must be greater than zero"
        onSearchChange={() => {}}
        onProductChange={() => {}}
        onQuantityChange={() => {}}
        onSerialsChange={() => {}}
        onRemove={() => {}}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Quantity must be greater than zero',
    )
    expectAlignedRow('Line item 1', 'Remove line item 1')
  })

  it('keeps adjustment controls and Remove aligned when quantity validation appears', () => {
    render(
      <AdjustLineRow
        index={0}
        product={null}
        countedQuantity="0"
        serials={[]}
        products={[]}
        search=""
        isLoading={false}
        error={null}
        disabled={false}
        disableRemove={false}
        countedQuantityError="Quantity must be valid"
        onSearchChange={() => {}}
        onProductChange={() => {}}
        onCountedQuantityChange={() => {}}
        onSerialsChange={() => {}}
        onRemove={() => {}}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Quantity must be valid',
    )
    expectAlignedRow('Adjustment line 1', 'Remove adjustment line 1')
  })

  it('keeps purchase-order controls and Remove aligned when a field error appears', () => {
    render(
      <LineItemsEditor
        value={[{ key: 'one', product: null, quantity: 0 }]}
        onChange={() => {}}
        products={[]}
        search=""
        onSearchChange={() => {}}
        fieldErrors={{ 0: { quantity: 'Quantity must be valid' } }}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Quantity must be valid',
    )
    expectAlignedRow('Line item 1', 'Remove line item 1')
  })
})