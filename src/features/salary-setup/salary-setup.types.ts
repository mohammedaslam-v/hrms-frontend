import type { SalaryOverride } from '../employees'

/** The latest saved pay for a person; may be dated ahead (`startsLater`). */
export interface SalarySetupCurrent {
  startsLater: boolean
  effectiveFrom: string
  ctc: number
  variablePay: number
  bonus: number
  revisionNote: string | null
  /** Null = the formula applies. */
  components: SalaryOverride | null
  isPlaceholder: boolean
}

export interface SalarySetupRow {
  employeeId: number
  employeeCode: string
  fullName: string
  designation: string | null
  department: string | null
  category: string | null
  workState: string
  dateOfJoining: string | null
  /** Paid a flat retainer (CTC ÷ 12) with 1% TDS — no Basic/HRA split, PF, PT or gratuity. */
  isContractor: boolean
  current: SalarySetupCurrent | null
}

export interface SalarySetupView {
  rows: SalarySetupRow[]
  viewerId: number
  today: string
}

export interface SalarySetupInput {
  employeeId: number
  effectiveFrom: string
  ctc: number
  variablePay: number
  bonus: number
  revisionNote: string | null
  components: SalaryOverride | null
}

export interface SalarySetupResult {
  employeeId: number
  ok: boolean
  error?: string
}
