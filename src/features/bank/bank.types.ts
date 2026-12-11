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
}
