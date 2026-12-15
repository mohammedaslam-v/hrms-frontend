import type { CSSProperties } from 'react'

/** Business / brand categories an employee can belong to. */
export const EMPLOYEE_CATEGORIES = ['Bambinos', 'Zing', 'Archways'] as const

export type EmployeeCategory = (typeof EMPLOYEE_CATEGORIES)[number]

export const CATEGORY_BADGE_STYLE: Record<string, CSSProperties> = {
  Bambinos: { background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' },
  Zing: { background: '#fef3c7', color: '#b45309', borderColor: '#fde68a' },
  Archways: { background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' },
}
