export interface EmployeeSalaryMeta {
  id: number
  code: string
  name: string
  title: string
  department: string
  dateOfJoining: string
  pan: string
  uan: string
  bankAccount: string
  ifsc?: string
  workState: string
}

export interface SalarySlipEarnings {
  basic: number
  hra: number
  special: number
  /** + arrears / − recovery for months already paid. Included in gross. */
  arrears: number
  /** One-off amounts HR added for the month. Included in gross; no PF on them. */
  incentive: number
  bonus: number
  otherEarnings: SlipLine[]
  gross: number
}

export interface SlipLine {
  label: string
  amount: number
}

export interface SalarySlipDeductions {
  employeePf: number
  professionalTax: number
  tds: number
  /** Extra TDS the month's one-off earnings cause. */
  oneOffTds: number
  loanEmi: number
  otherDeductions: SlipLine[]
  total: number
}

export interface SalarySlipEmployer {
  employerPf: number
  eps: number
  employerEpf: number
  pfWage: number
}

export interface SalarySlipYtd {
  annualCtc: number
  annualTax: number
  tdsDeductedTillDate: number
}

export interface SalarySlip {
  payMonth: string
  monthLabel: string
  monthDays: number
  payableDays: number
  lopDays: number
  lopAmount: number
  /** One day of pay this month. */
  lopRate: number
  isContractor: boolean
  employee: EmployeeSalaryMeta
  earnings: SalarySlipEarnings
  deductions: SalarySlipDeductions
  netPay: number
  netPayWords: string
  employer: SalarySlipEmployer
  ytd: SalarySlipYtd
  /** Paid = the bank confirmed this slip; Provisional = may still change. */
  status: 'Paid' | 'Provisional'
  isFrozen: boolean
  /** Set only on the payslip for the month an appraisal starts. */
  appraisal?: SlipAppraisal | null
}

export interface AnnualStructureView {
  /** A contractor: whole fee paid, no PF/HRA/gratuity, flat TDS. */
  isContractor?: boolean
  contractorTdsRate?: number
  ctc: number
  basicAnnual: number
  basicMonthly: number
  hraAnnual: number
  hraMonthly: number
  specialAnnual: number
  specialMonthly: number
  eePfAnnual: number
  eePfMonthly: number
  erPfAnnual: number
  erPfMonthly: number
  gratuityAnnual: number
  gratuityMonthly: number
  grossAnnual: number
  grossMonthly: number
  variablePay: number
  bonus: number
  annualTax: number
}

export interface PayslipHistoryItem {
  monthKey: string
  monthLabel: string
  netPay: number
  status: 'Paid' | 'Generated'
}

export interface EmployeeLoanView {
  id: number
  purpose: string
  principal: number
  emi: number
  interestRate: number
  startMonth: string
  tenureMonths: number
  paidMonths: number
  repaidAmount: number
  outstandingAmount: number
  finalMonth: string
  status: string
}

export interface CompanySalaryConfig {
  name: string
  address: string
  pan: string
  tan: string
  fy: string
  ay: string
}

export interface MySalaryView {
  /** The viewer is an admin: may edit pay for this employee from the Payroll page. */
  isAdmin: boolean
  /** The pay is a dummy figure, not the real salary; payouts refuse it. */
  isPlaceholderPay: boolean
  slip: SalarySlip | null
  annualStructure: AnnualStructureView
  history: PayslipHistoryItem[]
  loan: EmployeeLoanView | null
  company: CompanySalaryConfig
}

/** An appraisal, as the payslip for the month it starts shows it. */
export interface SlipAppraisal {
  effectiveFrom: string
  /** Null when there was no earlier pay to compare with. */
  previousCtc: number | null
  newCtc: number
  increase: number | null
  increasePct: number | null
  note: string | null
}
