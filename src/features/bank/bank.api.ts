import { request } from '../../shared/api/client'
import type { BankAccountView } from './bank.types'

/**
 * Bank details live behind their own admin-only API: every change and every
 * early approval needs the admin's emailed code (the same step-up code as a
 * payout), and every full-number reveal is logged.
 */
export const bankApi = {
  get: (employeeId: number) => request<BankAccountView>(`/bank-accounts/${employeeId}`),

  /** Emails the signed-in admin a code. */
  requestOtp: () =>
    request<{ challengeId: string; sentTo: string }>('/payouts/request-otp', { method: 'POST' }),

  change: (
    employeeId: number,
    body: { bankName: string; accountNo: string; ifscCode: string; challengeId: string; otp: string },
  ) =>
    request<BankAccountView>(`/bank-accounts/${employeeId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  approve: (employeeId: number, challengeId: string, otp: string) =>
    request<BankAccountView>(`/bank-accounts/${employeeId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    }),

  reveal: (employeeId: number) =>
    request<{ accountNo: string | null }>(`/bank-accounts/${employeeId}/reveal`, { method: 'POST' }),
}
