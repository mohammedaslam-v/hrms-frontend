import { request } from '../../shared/api/client'
import type { BankAccountView, BankRequestView, MyBankView } from './bank.types'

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

  // ── your own account (any employee) ──

  mine: () => request<MyBankView>('/bank-accounts/me'),

  /** Emails you a code to confirm your request. */
  requestMyOtp: () =>
    request<{ challengeId: string; sentTo: string }>('/bank-accounts/me/request-otp', { method: 'POST' }),

  submitMine: (body: { bankName: string; accountNo: string; ifscCode: string; challengeId: string; otp: string }) =>
    request<MyBankView>('/bank-accounts/me/requests', { method: 'POST', body: JSON.stringify(body) }),

  cancelMine: (requestId: number) =>
    request<MyBankView>(`/bank-accounts/me/requests/${requestId}/cancel`, { method: 'POST' }),

  // ── admin: requests ──

  requests: (status: 'pending' | 'all') => request<BankRequestView[]>(`/bank-accounts/requests?status=${status}`),

  awaitingMe: () => request<{ count: number }>('/bank-accounts/requests/awaiting-me'),

  approveRequest: (requestId: number, challengeId: string, otp: string) =>
    request<BankRequestView>(`/bank-accounts/requests/${requestId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    }),

  rejectRequest: (requestId: number, reason: string) =>
    request<BankRequestView>(`/bank-accounts/requests/${requestId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  cancelRequest: (requestId: number) =>
    request<BankRequestView>(`/bank-accounts/requests/${requestId}/cancel`, { method: 'POST' }),
}
