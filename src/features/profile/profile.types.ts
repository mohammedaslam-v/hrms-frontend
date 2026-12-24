import type { FeedbackRecord } from '../feedback'
import type { GoalView } from '../goals'
import type { ProjectRecord } from '../projects'

export type WorkMode = 'WFH' | 'WFO' | 'Hybrid'

/** Why the viewer is being shown this page — decided by the server, not the UI. */
export type ProfileAccess = 'self' | 'manager' | 'admin'

export type DocumentKey =
  | 'pan'
  | 'aadhaar'
  | 'photo'
  | 'resume'
  | 'permanentAddress'
  | 'temporaryAddress'

export interface ProfileDocument {
  key: DocumentKey | string
  label: string
  path: string
  docNumber?: string | null
}

export interface UploadDocumentPayload {
  key: DocumentKey | string
  label?: string
  fileName?: string
  fileBase64?: string
  docNumber?: string
}


/** Pay, for a viewer entitled to see it. Assembled and gated on the server. */
export interface CompensationView {
  effectiveFrom: string
  ctc: number
  variablePay: number
  bonus: number
  esopUnits: number
  esopVestedPct: number
  /** Units actually held today. Computed server-side — the card never does pay arithmetic. */
  esopVestedUnits: number
  revisionNote: string | null
  /** A dummy figure awaiting the real one from HR. Payouts refuse to pay on it. */
  isPlaceholder: boolean
}

export interface ProfileView {
  access: ProfileAccess
  isSelf: boolean

  employeeId: number
  employeeCode: string
  fullName: string
  workEmail: string
  designation: string | null
  department: string | null
  departmentId?: number | null
  departmentCode?: string | null
  departmentColor?: string | null
  roleId?: number | null
  portalRoleCode?: string | null
  portalRoleName?: string | null
  workMode: WorkMode
  workState: string
  shiftStart: string
  shiftEnd: string
  weeklyOff: string[]
  dateOfJoining: string
  dateOfLeaving: string | null
  managerId?: number | null
  managerName: string | null
  role?: 'employee' | 'manager' | 'admin'
  hrmsRole?: 'employee' | 'admin'

  mobile: string | null
  /** Null when a manager is viewing a report — withheld by the server, not hidden here. */
  personalEmail: string | null
  dateOfBirth: string | null
  emergencyMobile: string | null
  emergencyContactName: string | null
  emergencyContactRelation: string | null
  /** HR has exempted this person from the profile gate. */
  profileGateExempt?: boolean
  city: string | null
  linkedinProfile: string | null
  panNumber?: string | null
  aadharNumber?: string | null
  /** For the attendance geofence. Null when not saved, or withheld from a manager. */
  homeLocation?: HomeLocation | null
  /** WFO / WFH — this person's geofence uses a home location. */
  homeLocationRequired?: boolean
  /** The employee has used their one save; only HR can change it now. */
  homeLocationLocked?: boolean
  confirmationDate?: string | null
  uan?: string | null
  pfNumber?: string | null
  bankName?: string | null
  ifscCode?: string | null
  accountNo?: string | null

  documents: ProfileDocument[]
  leaveBalance: number

  /**
   * Null means one of two things, and `canSeeCompensation` tells them apart:
   * this viewer may not see pay, or nobody has loaded it yet. The card says
   * something different in each case.
   */
  compensation: CompensationView | null
  canSeeCompensation: boolean

  /** Not gated the way pay is — a goal is work, and a manager should see it. */
  goals: GoalView[]

  projects: ProjectRecord[]
  /** Already filtered by the server — restricted notes never reach the subject. */
  feedback: FeedbackRecord[]

  // ---- lifecycle & exit flags -------------------------------------------
  employmentType?: string
  isContractor?: boolean
  category?: string | null
  isLoginDisabled?: boolean
  loginDisabledAt?: string | null
  isSalaryStopped?: boolean
  salaryStoppedAt?: string | null
  salaryStopReason?: string | null
  resignationDate?: string | null
  resignationReason?: string | null
  isNoticeServing?: boolean
  lastWorkingDay?: string | null
  isRehireEligible?: boolean
  exitNotes?: string | null
  deletedAt?: string | null
}

export interface DismissEmployeePayload {
  resignationDate: string | null
  resignationReason: string
  isNoticeServing: boolean
  lastWorkingDay: string
  isRehireEligible: boolean
  exitNotes?: string
}

/**
 * Bringing an exited employee back. 'new_stint' makes rejoinDate the new date
 * of joining; 'withdrawn' keeps the original one (continuous service).
 */
export interface RejoinEmployeePayload {
  mode: 'new_stint' | 'withdrawn'
  rejoinDate?: string
  note?: string
}

export interface ToggleSalaryPayload {
  stopped: boolean
  reason?: string
}

export interface UpdateCompensationPayload {
  effectiveFrom?: string
  ctc: number
  variablePay?: number
  bonus?: number
  esopUnits?: number
  esopVestedPct?: number
  revisionNote?: string
}

export interface UpdatePersonalDetailsPayload {
  email?: string | null
  mobile?: string | null
  dateOfBirth?: string | null
  pan?: string | null
  aadhar?: string | null
  workLocation?: string | null
  shiftStart?: string | null
  shiftEnd?: string | null
  weeklyOff?: string[] | string | null
  dateOfJoining?: string | null
  leaveBalance?: number | null
  managerId?: number | null
  role?: 'employee' | 'manager' | 'admin' | null
  confirmationDate?: string | null
  dateOfLeaving?: string | null
  uan?: string | null
  pfNumber?: string | null
  bankName?: string | null
  ifscCode?: string | null
  accountNo?: string | null
  category?: string | null
  /** Both or neither. Empty strings clear it (HR only). */
  homeLat?: number | string | null
  homeLng?: number | string | null
}

/** The one saved location besides the office — WFH's only one, WFO's second. */
export interface HomeLocation {
  lat: number
  lng: number
  setAt: string | null
  setById: number | null
  setByName: string | null
}

export interface HomeLocationStatus {
  required: boolean
  saved: boolean
}

export const WORK_MODE_CLASS: Record<WorkMode, string> = {
  WFH: 'c-wfh',
  WFO: 'c-wfo',
  Hybrid: 'c-leave',
}
