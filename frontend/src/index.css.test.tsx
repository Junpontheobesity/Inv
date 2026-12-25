import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Skeleton } from '@/components/shared/Skeleton'
import { Input } from '@/components/ui/input'
import { Table, TableHeader, TableRow } from '@/components/ui/table'

const indexCss = readFileSync(resolve(import.meta.dirname, 'index.css'), 'utf-8')

function readToken(name: string): string | null {
  const match = indexCss.match(new RegExp(`${name}:\\s*([^;]+);`))
  return match ? match[1].trim().toLowerCase() : null
}

describe('surface canvas token hierarchy', () => {
  it('separates page canvas, white cards, table headers, and muted/hover states', () => {
    expect(readToken('--color-background')).toBe('#f1f5f9')
    expect(readToken('--color-surface')).toBe('#ffffff')
    expect(readToken('--color-border')).toBe('#e2e8f0')
    expect(readToken('--color-surface-subtle')).toBe('#f8fafc')
    expect(readToken('--color-surface-muted')).toBe('#e2e8f0')
    expect(readToken('--color-surface-hover')).toBe('#e2e8f0')
    expect(readToken('--color-po-draft-bg')).toBe('#e2e8f0')
  })

  it('keeps table headers on surface-subtle, skeletons on surface-muted, and disabled inputs solid', () => {
    const { container } = render(
      <div>
        <Skeleton className="h-4 w-24" />
        <Input aria-label="Disabled field" disabled />
        <Table>
          <TableHeader>
            <TableRow />
          </TableHeader>
        </Table>
      </div>,
    )

    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass('bg-surface-muted')
    expect(screen.getByLabelText('Disabled field')).toHaveClass(
      'disabled:border-border',
      'disabled:bg-surface-muted',
      'disabled:text-secondary',
    )
    expect(screen.getByLabelText('Disabled field')).not.toHaveClass('disabled:opacity-60')
    expect(container.querySelector('thead')).toHaveClass('bg-surface-subtle')
    expect(container.querySelector('tbody tr, thead tr')).toHaveClass('hover:bg-surface-subtle')
  })
})
