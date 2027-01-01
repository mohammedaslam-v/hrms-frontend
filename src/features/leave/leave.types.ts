export type LeaveType = 'Casual' | 'Sick' | 'Earned' | 'Unpaid' | 'Holiday'

/** Leave figures: one decimal for half days, two for a 1.25 monthly credit. */
export const fmtDays = (n: number): string =>
  Math.round(n * 10) === Math.round(n * 100) / 10 ? n.toFixed(1) : n.toFixed(2)

/** The year's optional holidays as one employee sees them. */
export interface OptionalHolidaysView {
  limit: number
  used: number
  items: {
    id: number
    leaveYear: number
    name: string
    /** Null: the employee picks the date (e.g. Diwali). */
    date: string | null
    takenRef: string | null
    takenStatus: 'Pending' | 'Approved' | null
  }[]
}

/** Which half of the day a half-day request covers. */
export type HalfDaySession = 'first' | 'second'

export const HALF_DAY_LABEL: Record<HalfDaySession, string> = {
  first: 'Session 1',
  second: 'Session 2',
}
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'

export interface ApprovalStep {
  by: number
  name: string
  at: string
  note?: string | null
  role?: 'manager' | 'senior_manager' | 'admin'
}

export interface ApprovalProgress {
  l1?: ApprovalStep | null
  l2?: ApprovalStep | null
}

export interface LedgerRow {
  month: string
  credit: number
  taken: number
  unpaid: number
  lop: number
  /** Running balance at month end. Negative while a debt is outstanding. */
  closing: number
}

export interface LeaveLedger {
  opening: number
  credited: number
  taken: number
  lop: number
  pending: number
  adjustments: number
  balance: number
  /**
   * Balance after everything already approved, including leave in months not
   * yet arrived, minus anything still awaiting approval.
   */
  available: number
  /** Loss of pay already decided for months ahead; not yet in `lop`. */
  upcomingLop: number
  rows: LedgerRow[]
  lastLeaveOn: string | null
}

export interface LeaveRequest {
  id: number
  employeeId?: number
  ref: string
  leaveType: LeaveType
  fromDate: string
  toDate: string
  days: number
  unpaidDays: number
  status: LeaveStatus
  reason: string
  appliedOn: string
  decidedBy: string | null
  isHalfDay: boolean
  halfDaySession: HalfDaySession | null
  /** Days of this request deducted so far — a request running into a future
      month only counts its elapsed portion, so the ledger stays balanced. */
  daysCounted: number
  isTwoLevel?: boolean
  directApproval?: ApprovalStep | null
  seniorApproval?: ApprovalStep | null
  directManagerName?: string | null
  managerName?: string | null
  grandManagerName?: string | null
  awaitingApproval?: 'direct' | 'senior' | 'both' | null
  decisionNote?: string | null
  /** 'Holiday' requests: which optional holiday. */
  holidayName?: string | null
}

export interface LeavePolicy {
  leaveYear: number
  leavePerMonth: number
  annualEntitlement: number
  carryCap: number
  weeklyOff: string[]
}

export interface MyLeaveView {
  employee?: {
    id: number
    fullName: string
    employeeCode: string
    designation: string | null
  }
  isSelf?: boolean
  ledger: LeaveLedger
  requests: LeaveRequest[]
  policy: LeavePolicy
  monthlyTaken: { month: string; days: number }[]
  optionalHolidays?: OptionalHolidaysView
}

export interface LeavePreview {
  days: number
  skippedDays: number
  balanceNow: number
  balanceAfter: number
  paidDays: number
  unpaidDays: number
  canSubmit: boolean
  message: string
  existingLeave?: {
    ref: string
    status: string
    fromDate: string
    toDate: string
    days: number
    leaveType: string
  }
}

export interface ApplyLeavePayload {
  leaveType: LeaveType
  halfDaySession?: HalfDaySession | null
  fromDate: string
  toDate: string
  isHalfDay: boolean
  reason: string
  /** Required for 'Holiday'. */
  optionalHolidayId?: number | null
}

// ---------------------------------------------------------------- approvals

export interface PendingApproval {
  id: number
  ref: string
  employeeId: number
  employeeName: string
  employeeCode: string
  designation: string | null
  department?: string | null
  leaveType: LeaveType
  fromDate: string
  toDate: string
  days: number
  reason: string
  appliedOn: string
  isHalfDay: boolean
  halfDaySession: HalfDaySession | null
  balanceNow: number
  balanceAfter: number
  paidDays: number
  unpaidDays: number
  /** Approving would take the balance below zero — needs explicit confirmation. */
  createsLossOfPay: boolean
  isTwoLevel?: boolean
  directApproval?: ApprovalStep | null
  seniorApproval?: ApprovalStep | null
  directManagerName?: string | null
  managerName?: string | null
  grandManagerName?: string | null
  hasViewerApproved?: boolean
  awaitingApproval?: 'direct' | 'senior' | 'both' | null
  decisionNote?: string | null
  holidayName?: string | null
}

export interface TeamBalanceRow {
  employeeId: number
  employeeCode: string
  employeeName: string
  designation: string | null
  opening: number
  credited: number
  taken: number
  lop: number
  pending: number
  balance: number
  lastLeaveOn: string | null
}

export interface ApprovalsView {
  pending: PendingApproval[]
  balances: TeamBalanceRow[]
  log: (LeaveRequest & { employeeName: string })[]
  policy: {
    leaveYear: number
    leavePerMonth: number
    annualEntitlement: number
    carryCap: number
  }
  teamSize: number
  isAdmin?: boolean
  allManagers?: string[]
}

export interface DecisionResult {
  view: ApprovalsView
  message: string
  convertedToUnpaid: boolean
}

export interface OnLeaveEmployee {
  employeeId: number
  fullName: string
  employeeCode: string
  department: string | null
  designation: string | null
  leaveType: LeaveType
  isHalfDay: boolean
  halfDaySession: HalfDaySession | null
  fromDate: string
  toDate: string
}

export interface EditApprovedLeavePayload {
  fromDate: string
  toDate: string
  isHalfDay: boolean
  halfDaySession?: HalfDaySession | null
  leaveType: LeaveType
  adminNote: string
}

export interface EditApprovedResult {
  view: ApprovalsView
  message: string
  updatedRequest: LeaveRequest
}

export interface DeleteLeaveResult {
  view: ApprovalsView
  message: string
}

