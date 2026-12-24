import { request } from '../../shared/api/client'
import type {
  AppraisalEmployeeRow,
  AppraisalInput,
  AppraisalsView,
  PanStatusInput,
  PanStatusView,
  SalarySetupInput,
  SalarySetupResult,
  SalarySetupView,
} from './salary-setup.types'

export const salarySetupApi = {
  /** Every current employee with their latest saved pay. Admins only. */
  list: () => request<SalarySetupView>('/salary-setup'),

  /** One row or many; each succeeds or fails on its own. */
  save: (rows: SalarySetupInput[]) =>
    request<{ results: SalarySetupResult[] }>('/salary-setup', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  /** Every current employee with their pay history, for the Appraisals tab. */
  appraisals: () => request<AppraisalsView>('/salary-setup/appraisals'),

  /** Records one appraisal; returns that person's row with the new timeline. */
  saveAppraisal: (input: AppraisalInput) =>
    request<AppraisalEmployeeRow>('/salary-setup/appraisals', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** Everyone's PAN and PAN status, or one person's (for their profile). */
  panStatuses: (employeeId?: number) =>
    request<PanStatusView>(employeeId ? `/salary-setup/pan-status?employeeId=${employeeId}` : '/salary-setup/pan-status'),

  /** One row or many; each succeeds or fails on its own. */
  savePanStatuses: (rows: PanStatusInput[]) =>
    request<{ results: SalarySetupResult[] }>('/salary-setup/pan-status', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),
}
