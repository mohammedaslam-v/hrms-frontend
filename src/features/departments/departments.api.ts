import { request } from '../../shared/api/client'
import type {
  CreateDepartmentPayload,
  DepartmentRecord,
  RoleOption,
  UpdateDepartmentPayload,
} from './departments.types'

export const departmentsApi = {
  list: (includeInactive = true): Promise<DepartmentRecord[]> =>
    request<DepartmentRecord[]>(`/departments${includeInactive ? '?includeInactive=1' : ''}`),

  listRoles: (includeInactive = false): Promise<RoleOption[]> =>
    request<RoleOption[]>(`/departments/roles${includeInactive ? '?includeInactive=1' : ''}`),

  getById: (id: number): Promise<DepartmentRecord> =>
    request<DepartmentRecord>(`/departments/${id}`),

  create: (payload: CreateDepartmentPayload): Promise<DepartmentRecord> =>
    request<DepartmentRecord>('/departments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: number, payload: UpdateDepartmentPayload): Promise<DepartmentRecord> =>
    request<DepartmentRecord>(`/departments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  reassign: (
    id: number,
    targetDepartmentId: number | null,
    deleteSource = false,
  ): Promise<{ movedEmployees: number; movedAdmins: number; deleted: boolean }> =>
    request<{ movedEmployees: number; movedAdmins: number; deleted: boolean }>(
      `/departments/${id}/reassign`,
      {
        method: 'POST',
        body: JSON.stringify({ targetDepartmentId, deleteSource }),
      },
    ),

  delete: (id: number, reassignTo?: number | null): Promise<void> => {
    const query =
      reassignTo !== undefined ? `?reassignTo=${reassignTo === null ? 'null' : reassignTo}` : ''
    return request<void>(`/departments/${id}${query}`, { method: 'DELETE' })
  },
}
