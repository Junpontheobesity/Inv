import type { DashboardCategoryValue } from '../types'

export const TOP_CATEGORY_LIMIT = 5

export interface CategoryDisplayRow extends DashboardCategoryValue {
  share: number
  percentage: number
  otherCount?: number
}

export function getInventoryValueTotal(
  categories: readonly DashboardCategoryValue[],
): number {
  return categories.reduce(
    (total, category) => total + Number(category.value),
    0,
  )
}

export function calculateCategoryShares<T extends DashboardCategoryValue>(
  categories: readonly T[],
): Array<
  T & {
    share: number
    percentage: number
  }
> {
  const total = getInventoryValueTotal(categories)
  if (total <= 0) {
    return categories.map((category) => ({
      ...category,
      share: 0,
      percentage: 0,
    }))
  }

  const rawShares = categories.map((category, index) => {
    const rawPercentage = (Number(category.value) / total) * 100
    const scaled = rawPercentage * 10
    return {
      index,
      category,
      rawPercentage,
      tenths: Math.floor(scaled),
      remainder: scaled - Math.floor(scaled),
    }
  })

  let remainingTenths =
    1000 - rawShares.reduce((totalTenths, share) => totalTenths + share.tenths, 0)
  const allocationOrder = [...rawShares].sort(
    (left, right) =>
      right.remainder - left.remainder || left.index - right.index,
  )

  const allocatedTenths = new Map(
    rawShares.map((share) => [share.index, share.tenths]),
  )
  for (const share of allocationOrder) {
    if (remainingTenths <= 0) break
    allocatedTenths.set(
      share.index,
      (allocatedTenths.get(share.index) ?? 0) + 1,
    )
    remainingTenths -= 1
  }

  return rawShares.map((share) => ({
    ...share.category,
    share: share.rawPercentage,
    percentage: (allocatedTenths.get(share.index) ?? 0) / 10,
  }))
}

export function getCategoryChartRows(
  categories: readonly DashboardCategoryValue[],
): DashboardCategoryValue[] {
  return [...categories].sort(
    (left, right) =>
      Number(right.value) - Number(left.value) ||
      left.category_name.localeCompare(right.category_name),
  )
}

export function getDisplayCategoryRows(
  categories: readonly DashboardCategoryValue[],
  showAll: boolean,
): CategoryDisplayRow[] {
  const sorted = getCategoryChartRows(categories)
  if (showAll || sorted.length <= TOP_CATEGORY_LIMIT) {
    return calculateCategoryShares(sorted)
  }

  const topCategories = sorted.slice(0, TOP_CATEGORY_LIMIT)
  const remainder = sorted.slice(TOP_CATEGORY_LIMIT)
  const otherTotal = getInventoryValueTotal(remainder)
  const grouped: Array<DashboardCategoryValue & { otherCount?: number }> = [
    ...topCategories,
    {
      category_id: -1,
      category_name: 'Other',
      value: otherTotal.toFixed(2),
      otherCount: remainder.length,
    },
  ]

  return calculateCategoryShares(grouped)
}
