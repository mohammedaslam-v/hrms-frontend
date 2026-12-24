export interface SlabBreakupRow {
  from: number
  to: number | null
  rate: number
  amount: number
  tax: number
}

export interface TaxComputationView {
  basicAnnual: number
  hraAnnual: number
  specialAnnual: number
  variablePay: number
  bonus: number
  grossSalary: number
  stdDeduction: number
  npsDeduction: number
  taxableIncome: number
  slabTax: number
  rebate87A: number
  marginalRelief87A: number
  surchargeRate: number
  surchargeAmount: number
  surchargeRelief: number
  cessRate: number
  cessAmount: number
  totalTax: number
  monthlyTds: number
  effectiveTaxRate: number
  /** Set only for a contractor: the flat TDS rate (0.01 = 1%). No slabs apply. */
  contractorTdsRate?: number
}

export interface TdsScheduleView {
  monthsElapsed: number
  totalMonths: number
  deductedTillDate: number
  remainingThisFy: number
  percentageDeducted: number
  explanationNote: string
}

export interface EmployeeTaxMeta {
  id: number
  code: string
  name: string
  title: string
  department: string
  pan: string
  dateOfJoining: string
  isContractor: boolean
  /** Set when TDS is at the higher rate: PAN inoperative, or no valid PAN on record. */
  higherTds?: 'inoperative' | 'missing' | null
}

export interface MyTaxResponse {
  employee: EmployeeTaxMeta
  computation: TaxComputationView
  slabRows: SlabBreakupRow[]
  schedule: TdsScheduleView
  company: {
    name: string
    address: string
    pan: string
    tan: string
    fy: string
    ay: string
  }
}

/** One line of the Company TDS register — the basis of the quarterly Form 24Q. */
export interface TaxRegisterRow {
  employeeId: number
  code: string
  name: string
  department: string
  pan: string
  /** Flat 1% TDS u/s 194C, no slabs — files in 26Q, not 24Q. */
  isContractor: boolean
  /** Set when TDS is at the higher rate (PAN inoperative / missing). */
  higherTds?: 'inoperative' | 'missing' | null
  grossSalary: number
  stdDeduction: number
  taxableIncome: number
  slabTax: number
  rebate87A: number
  cessAmount: number
  totalTax: number
  monthlyTds: number
  deductedTillDate: number
}

export interface TaxRegisterTotals {
  people: number
  grossSalary: number
  taxableIncome: number
  totalTax: number
  monthlyTds: number
  deductedTillDate: number
}

export interface TaxRegisterResponse {
  rows: TaxRegisterRow[]
  totals: TaxRegisterTotals
  departments: string[]
  company: { name: string; address: string; pan: string; tan: string; fy: string; ay: string }
  /** No payslip has been frozen yet, so "Deducted YTD" is zero for everybody. */
  noPayslipsYet: boolean
}
