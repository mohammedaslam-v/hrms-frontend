import type { BankChangeState } from '../../bank';
export type PayoutStatus =
  | 'queued'
  | 'pending'
  | 'processing'
  | 'processed'
  | 'failed'
  | 'reversed'
  | 'rejected'
  | 'cancelled'
  | 'not_pushed';

/** The saved slip's state. Not calculated = on the roster, no slip saved yet. */
export type SlipStatus = 'draft' | 'processing' | 'paid' | 'failed' | 'on_hold';
export type PayrollRowStatus = 'not_calculated' | SlipStatus;

export interface SlipLine {
  label: string;
  amount: number;
}

/** Every amount on a saved slip. */
export interface SlipFigures {
  basic: number;
  hra: number;
  special: number;
  arrears: number;
  incentive: number;
  bonus: number;
  otherEarnings: SlipLine[];
  gross: number;
  lopRate: number;
  lopAmount: number;
  employeePf: number;
  professionalTax: number;
  tds: number;
  oneOffTds: number;
  loanEmi: number;
  otherDeductions: SlipLine[];
  totalDeductions: number;
  netPay: number;
  /** Deductions earnings could not cover. Above 0 = cannot be paid. */
  shortfall: number;
  employerPf: number;
  eps: number;
  employerEpf: number;
  pfWage: number;
}

export interface PayrollEmployeeItem {
  employeeId: number;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  employmentType: string;
  workState: string;
  dateOfJoining: string;
  dateOfLeaving: string | null;
  /** Last working day is already past. Serving notice counts as active. */
  resigned: boolean;
  bankName: string | null;
  accountNo: string | null;
  ifscCode: string | null;

  status: PayrollRowStatus;
  monthDays: number | null;
  payableDays: number | null;
  lopDays: number;
  /** HR set the LOP days by hand. */
  lopOverridden: boolean;
  /** Incentive, bonus, other lines and LOP override on this month. */
  adjustmentCount: number;
  /** Null until the month is refreshed. */
  figures: SlipFigures | null;
  /** Why it cannot be paid now, in words; null when it can. */
  payBlocker: string | null;
  /** "Bank changed this cycle": still waiting, or changed during this pay month. */
  bankChange: BankChangeState | null;
  isPlaceholderPay: boolean;
  /** Why it is on hold, who held it and when; null unless on hold. */
  hold: { reason: string; byName: string | null; at: string } | null;

  // Flat copies of `figures` (0 when not calculated). `tds` = regular + one-off.
  basic: number;
  hra: number;
  special: number;
  arrears: number;
  gross: number;
  lopAmount: number;
  employeePf: number;
  professionalTax: number;
  tds: number;
  loanEmi: number;
  totalDeductions: number;
  netPay: number;
  employerPf: number;

  payoutId?: number;
  razorpayPayoutId?: string | null;
  payoutStatus: PayoutStatus;
  utr?: string | null;
  failureReason?: string | null;
}

export interface PayrollKpis {
  onPayroll: number;
  activeCount: number;
  resignedCount: number;
  grossPayout: number;
  netDisbursement: number;
  disbursedAmount: number;
  pendingDisbursement: number;
  pfRemittance: number;
  tdsDeposit: number;
  /** Incentive + bonus + other earnings. */
  incentives: number;
}

export interface AvailableMonth {
  monthKey: string;
  monthDate: string;
  label: string;
}

export interface PayrollRunView {
  status: 'open' | 'closed';
  employeeCount: number;
  lastRefreshedAt: string | null;
  lastRefreshedByName: string | null;
  closedAt: string | null;
  closedByName: string | null;
  /** Every roster person has a slip and each is paid or on hold. */
  canClose: boolean;
}

export interface PayrollMonthView {
  month: string; // YYYY-MM-01
  monthKey: string; // YYYY-MM
  monthLabel: string;
  /** '' before the first Refresh. */
  lastCalculatedAt: string;
  /** Null until the month is refreshed for the first time. */
  run: PayrollRunView | null;
  kpis: PayrollKpis;
  employees: PayrollEmployeeItem[];
  availableMonths: AvailableMonth[];
  /** False while the server has salary payouts switched off; Pay is disabled. */
  salaryPushEnabled?: boolean;
  salaryPushOffReason?: string | null;
}

export interface PayrollRefreshError {
  employeeId: number;
  name: string;
  message: string;
}

export interface PayrollRefreshResult extends PayrollMonthView {
  errors: PayrollRefreshError[];
}

export type AmountAdjustmentKind = 'incentive' | 'bonus' | 'other_earning' | 'other_deduction';

export interface AmountAdjustment {
  kind: AmountAdjustmentKind;
  amount: number;
  label: string;
  note: string | null;
}

export interface PayrollAdjustmentItem extends AmountAdjustment {
  id: number;
  createdByName: string | null;
  createdAt: string;
}

/** What the Edit pay modal opens with. */
export interface PayrollAdjustmentsView {
  employeeId: number;
  monthKey: string;
  /** LOP days attendance and leave give, before any override. */
  attendanceLopDays: number;
  lopOverride: { lopDays: number; reason: string } | null;
  items: PayrollAdjustmentItem[];
  row: PayrollEmployeeItem;
  /** False when the month is closed or the slip is processing or paid. */
  editable: boolean;
}

/** The body the Edit pay modal sends to preview and save. */
export interface PayrollAdjustmentBody {
  lopOverride: { lopDays: number; reason: string } | null;
  items: AmountAdjustment[];
}

/** The slip as saved now, and as it would be. */
export interface PayrollPreview {
  before: SlipFigures | null;
  after: SlipFigures;
  lopDays: number;
  payableDays: number;
}

export type PayrollCsvType = 'salary' | 'pf' | 'pt' | 'tds';

export interface PushSalaryResultItem {
  employeeId: number;
  employeeCode: string;
  fullName: string;
  amount: number;
  payoutId?: number;
  razorpayPayoutId?: string | null;
  status: PayoutStatus;
  error?: string;
}

export interface PushSalaryResponseDto {
  month: string;
  totalRequested: number;
  totalSuccess: number;
  totalFailed: number;
  totalAmount: number;
  items: PushSalaryResultItem[];
}

export interface CsvReconciliationResult {
  totalRows: number;
  updatedCount: number;
  notFoundCount: number;
  skippedCount: number;
  details: {
    payoutId: string;
    oldStatus?: string;
    newStatus: string;
    utr?: string;
    updated: boolean;
  }[];
}
