export interface RoleOption {
  id: number
  code: string
  name: string
  isAccessLevel: boolean
  isActive: boolean
  sortOrder: number
}

export interface DepartmentRoleMapping {
  id: number
  departmentId: number
  roleId: number
  roleCode: string
  roleName: string
  isAccessLevel: boolean
  isActive: boolean
  sortOrder: number
}

export interface DepartmentRecord {
  id: number
  code: string
  name: string
  color: string | null
  isActive: boolean
  sortOrder: number
  employeeCount: number
  adminCount: number
  roles: DepartmentRoleMapping[]
  createdAt: string
  updatedAt: string | null
}

export interface CreateDepartmentPayload {
  name: string
  code?: string
  color?: string | null
  isActive?: boolean
  sortOrder?: number
  roleIds?: number[]
}

export interface UpdateDepartmentPayload {
  name?: string
  color?: string | null
  isActive?: boolean
  sortOrder?: number
  roleIds?: number[]
}
