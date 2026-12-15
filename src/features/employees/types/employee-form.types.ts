import type { SalaryOverride } from '../utils/salary-calculator'
export type WorkMode = 'WFH' | 'WFO' | 'Hybrid'
export type HrmsRole = 'employee' | 'admin'

export interface DepartmentMetaOption {
  id: number
  code: string
  name: string
  color: string | null
}

export interface RoleMetaOption {
  id: number
  code: string
  name: string
  isAccessLevel: boolean
}

export interface DepartmentRoleMetaOption {
  id: number
  departmentId: number
  roleId: number
  roleCode: string
  roleName: string
  isAccessLevel: boolean
}

export interface ManagerOption {
  id: number
  name: string
  employeeCode: string
  department: string | null
  departmentId?: number | null
  designation: string | null
}

export interface EmployeeMetaDto {
  departments: string[]
  departmentOptions?: DepartmentMetaOption[]
  categories?: string[]
  roles?: RoleMetaOption[]
  departmentRoles?: DepartmentRoleMetaOption[]
  managers: ManagerOption[]
  workStates: string[]
  workModes: string[]
  esopVestingOptions: string[]
  nextEmployeeCode?: string
}

export interface CreateEmployeeRequestDto {
  fullName: string
  employeeCode?: string
  title?: string
  department?: string
  departmentId?: number | null
  newDepartmentName?: string | null
  roleId?: number | null
  managerId?: number | null
  dateOfJoining: string
  dateOfLeaving?: string | null
  dateOfBirth?: string | null
  workEmail: string
  phone?: string | null
  pan?: string | null
  uan?: string | null
  workState?: string
  openingLeave?: number
  employmentType?: string
  category?: string | null
  hrmsRole?: HrmsRole

  ctc: number
  variablePay?: number
  bonus?: number
  esopUnits?: number
  esopVesting?: string
  /** Monthly components, sent only when HR overrode the formula. */
  components?: SalaryOverride

  workMode?: WorkMode
  shiftStart?: string
  shiftEnd?: string
  weeklyOff?: string[]
}

export interface CreateEmployeeResponseDto {
  employeeId: number
  adminId: number
  employeeCode: string
  fullName: string
  workEmail: string
  /** Null when an existing portal login was linked rather than created. */
  temporaryPassword: string | null
  /** The person already had a portal account; only the HRMS record was added. */
  linkedExistingAccount: boolean
}

export interface EmployeeFormState {
  fullName: string
  employeeCode: string
  title: string
  employmentType: string
  category: string
  department: string
  departmentId: string
  newDepartmentName: string
  roleId: string
  hrmsRole: HrmsRole
  managerId: string
  dateOfJoining: string
  dateOfLeaving: string
  dateOfBirth: string
  workEmail: string
  phone: string
  pan: string
  uan: string
  workState: string
  openingLeave: number

  ctc: number
  payCycle: string
  /** Set once HR edits a component; null means the formula applies. */
  salaryOverride: SalaryOverride | null

  workMode: WorkMode
  shiftStart: string
  shiftEnd: string
  workingDays: string[]
}
