import {
  applySalaryEdit,
  calculatePt,
  formulaComponents,
  type SalaryField,
  type SalaryOverride,
} from '../employees'
import type { SalarySetupInput, SalarySetupRow } from './salary-setup.types'

/**
 * One row as it stands on screen. Built from the saved pay, changed by typing,
 * and compared with where it started to know whether there is anything to save.
 */
export interface Draft {
  effectiveFrom: string
  ctc: number
  components: SalaryOverride
  /** True once a component was typed: the figures are HR's own, not the formula's. */
  overridden: boolean
  variablePay: number
  bonus: number
  note: string
  /** Contractor: the whole monthly fee sits in Basic; no HRA, PF, PT or gratuity. */
  contractor: boolean
}

/**
 * A contractor's month: CTC ÷ 12 as one fee. Payroll pays exactly this (with 1%
 * TDS), so the row must not show the employee formula's PF or HRA.
 */
export const contractorComponents = (ctc: number): SalaryOverride => ({
  basicM: Math.round(Math.max(0, ctc || 0) / 12),
  hraM: 0,
  specialM: 0,
  employerPfM: 0,
  gratuityM: 0,
  employeePfM: 0,
  professionalTaxM: 0,
})

const componentsFor = (ctc: number, contractor: boolean) =>
  contractor ? contractorComponents(ctc) : formulaComponents(ctc)

const firstOfMonth = (today: string) => `${today.slice(0, 7)}-01`

function firstOfNextMonth(today: string): string {
  const y = Number(today.slice(0, 4))
  const m = Number(today.slice(5, 7))
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
}

/**
 * Where a row starts. The default date answers "when does a change apply":
 * - nobody's pay on record yet  → 1st of this month, so this month's payroll has it
 * - a dummy (placeholder) figure → its own date, so the real figure replaces it
 * - a revision already saved ahead → that date, so editing it does not add another
 * - otherwise                     → 1st of next month
 */
export function initialDraft(row: SalarySetupRow, today: string): Draft {
  const c = row.current
  const contractor = row.isContractor
  if (!c) {
    return {
      effectiveFrom: firstOfMonth(today),
      ctc: 0,
      components: componentsFor(0, contractor),
      overridden: false,
      variablePay: 0,
      bonus: 0,
      note: '',
      contractor,
    }
  }
  return {
    effectiveFrom: c.isPlaceholder || c.startsLater ? c.effectiveFrom : firstOfNextMonth(today),
    ctc: c.ctc,
    // A split saved for a contractor (before this rule) is ignored by payroll, so it is ignored here too.
    components: contractor ? contractorComponents(c.ctc) : c.components ?? formulaComponents(c.ctc),
    overridden: !contractor && Boolean(c.components),
    variablePay: c.variablePay,
    bonus: c.bonus,
    note: c.revisionNote ?? '',
    contractor,
  }
}

const sameComponents = (a: SalaryOverride, b: SalaryOverride) =>
  a.basicM === b.basicM &&
  a.hraM === b.hraM &&
  a.specialM === b.specialM &&
  a.employerPfM === b.employerPfM &&
  a.gratuityM === b.gratuityM &&
  a.employeePfM === b.employeePfM &&
  a.professionalTaxM === b.professionalTaxM

/** Something about the pay differs from what is saved. The date alone does not count. */
export function isDirty(d: Draft, start: Draft): boolean {
  return (
    d.ctc !== start.ctc ||
    d.variablePay !== start.variablePay ||
    d.bonus !== start.bonus ||
    d.note.trim() !== start.note.trim() ||
    d.overridden !== start.overridden ||
    !sameComponents(d.components, start.components)
  )
}

/** Why this row cannot be saved as it stands, or null. */
export function draftError(d: Draft): string | null {
  if (!d.ctc || d.ctc <= 0) return 'Enter the annual CTC'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.effectiveFrom)) return 'Pick the effective date'
  if (d.components.basicM <= 0) return 'Basic must be more than zero'
  if (d.components.specialM < 0) return 'Components add up to more than the CTC'
  if (d.note.length > 255) return 'Note is too long'
  return null
}

/** Monthly totals shown in the row. */
export function totals(d: Draft, workState: string) {
  const c = d.components
  const grossM = c.basicM + c.hraM + c.specialM
  const ptM = c.professionalTaxM ?? calculatePt(workState, grossM)
  return { grossM, ptM, netM: grossM - c.employeePfM - ptM }
}

// ---- edits ------------------------------------------------------------------

/** A new CTC starts again from the formula, as on Add employee. */
export const withCtc = (d: Draft, ctc: number): Draft => ({
  ...d,
  ctc: Math.max(0, Math.round(ctc || 0)),
  components: componentsFor(ctc, d.contractor),
  overridden: false,
})

/** One component typed; the rest follow the same rules as Add employee. */
export function withComponent(d: Draft, field: SalaryField, value: number, workState: string): Draft {
  if (d.contractor) return d // only the CTC is edited for a contractor
  const next = applySalaryEdit(d.components, field, value, d.ctc, workState)
  return { ...d, components: next.components, ctc: next.ctc, overridden: true }
}

/** PT cleared: back to the state's slab. */
export const withAutoPt = (d: Draft): Draft => d.contractor ? d : ({
  ...d,
  components: { ...d.components, professionalTaxM: null },
  overridden: true,
})

export const withFormula = (d: Draft): Draft => ({
  ...d,
  components: componentsFor(d.ctc, d.contractor),
  overridden: false,
})

/** Raise (or cut) the CTC by a percentage, rounded to the rupee. */
export const withRaise = (d: Draft, pct: number): Draft =>
  d.ctc > 0 ? withCtc(d, Math.round(d.ctc * (1 + pct / 100))) : d

export function toInput(employeeId: number, d: Draft): SalarySetupInput {
  return {
    employeeId,
    effectiveFrom: d.effectiveFrom,
    ctc: d.ctc,
    variablePay: d.variablePay,
    bonus: d.bonus,
    revisionNote: d.note.trim() || null,
    // Untouched formula figures are not stored, so a later rule change reaches them.
    // A contractor never has a split stored: payroll pays CTC ÷ 12.
    components: d.overridden && !d.contractor ? d.components : null,
  }
}
