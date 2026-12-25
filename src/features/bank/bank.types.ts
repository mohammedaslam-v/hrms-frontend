/** The latest bank change, as the backend describes it. Last four digits only. */
export interface BankChangeState {
  changeId: number
  changedAt: string
  changedByName: string | null
  holdUntil: string
  onHold: boolean
  approvedByName: string | null
  approvedAt: string | null
  oldLast4: string | null
  newLast4: string | null
  /** You may approve it early: it is waiting and you did not make it. */
  canApprove: boolean
}

export interface BankAccountView {
  employeeId: number
  fullName: string
  employeeCode: string
  bankName: string | null
  /** `XXXX 1234` */
  accountNoMasked: string | null
  ifscCode: string | null
  latestChange: BankChangeState | null
  history: BankChangeState[]
  waitHours: number
  /** A change waiting for admin approval, if any. */
  pendingRequest: BankRequestView | null
}

export type BankRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

/** A requested bank change. Last four digits only. */
export interface BankRequestView {
  requestId: number
  employeeId: number
  employeeName: string
  employeeCode: string
  department: string | null
  /** 'employee' = the person asked; 'admin' = an admin entered it for them (needs two approvals). */
  source: 'employee' | 'admin'
  requestedByName: string | null
  requestedAt: string
  status: BankRequestStatus
  oldBankName: string | null
  oldLast4: string | null
  oldIfsc: string | null
  newBankName: string
  newLast4: string
  newIfsc: string
  approvalsNeeded: number
  approvals: { name: string | null; at: string }[]
  rejectedByName: string | null
  rejectedAt: string | null
  rejectReason: string | null
  canApprove: boolean
  approveBlockedReason: string | null
  canReject: boolean
  canCancel: boolean
}

export interface MyBankView {
  bankName: string | null
  accountNoMasked: string | null
  ifscCode: string | null
  request: BankRequestView | null
  /** Null when you may submit today (7th to month end). */
  lockedReason: string | null
}
