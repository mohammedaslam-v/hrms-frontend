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

// ---- appraisals ---------------------------------------------------------------

/** First pay on record, an appraisal, or any other salary update. */
export type TimelineKind = 'joining' | 'appraisal' | 'revision'

export interface AppraisalTimelineEntry {
  effectiveFrom: string
  ctc: number
  previousCtc: number | null
  increase: number | null
  increasePct: number | null
  kind: TimelineKind
  note: string | null
  enteredBy: string | null
  /** Dated after today: agreed, not started yet. */
  startsLater: boolean
  isPlaceholder: boolean
}

export interface AppraisalEmployeeRow {
  employeeId: number
  employeeCode: string
  fullName: string
  designation: string | null
  department: string | null
  category: string | null
  workState: string
  dateOfJoining: string | null
  isContractor: boolean
  currentCtc: number | null
  currentSince: string | null
  /** The latest appraisal whose date has arrived. */
  lastAppraisal: { effectiveFrom: string; increasePct: number | null } | null
  /** The next appraisal saved with a date still ahead. */
  upcomingAppraisal: { effectiveFrom: string; increasePct: number | null } | null
  /** Appraisals that have taken effect. */
  appraisalCount: number
  /** Newest first. */
  timeline: AppraisalTimelineEntry[]
}

export interface AppraisalsView {
  rows: AppraisalEmployeeRow[]
  viewerId: number
  today: string
  /** YYYY-MM, inclusive. */
  earliestMonth: string
  latestMonth: string
}

export interface AppraisalInput {
  employeeId: number
  /** YYYY-MM — the appraisal starts on the 1st. */
  effectiveMonth: string
  newCtc: number
  note: string | null
}

// ---- PAN status ---------------------------------------------------------------

/** What HR marked after checking the Income Tax portal; null = not checked yet. */
export type PanStatus = 'operative' | 'inoperative'

export interface PanStatusRow {
  employeeId: number
  employeeCode: string
  fullName: string
  designation: string | null
  department: string | null
  category: string | null
  isContractor: boolean
  /** The PAN on record; null when none. */
  pan: string | null
  /** False when missing or not in the right shape — the higher TDS rate then applies. */
  hasValidPan: boolean
  panStatus: PanStatus | null
  checkedAt: string | null
  checkedBy: string | null
  /** Whether payroll takes the higher TDS rate for them, and why. */
  higherTds: 'inoperative' | 'missing' | null
}

export interface PanStatusView {
  rows: PanStatusRow[]
  viewerId: number
}

export interface PanStatusInput {
  employeeId: number
  status: PanStatus | null
}
