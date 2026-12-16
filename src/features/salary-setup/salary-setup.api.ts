import { request } from '../../shared/api/client'
import type { SalarySetupInput, SalarySetupResult, SalarySetupView } from './salary-setup.types'

export const salarySetupApi = {
  /** Every current employee with their latest saved pay. Admins only. */
  list: () => request<SalarySetupView>('/salary-setup'),

  /** One row or many; each succeeds or fails on its own. */
  save: (rows: SalarySetupInput[]) =>
    request<{ results: SalarySetupResult[] }>('/salary-setup', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),
}
