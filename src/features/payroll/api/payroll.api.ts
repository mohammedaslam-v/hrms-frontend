import { fetchBlob, request } from '../../../shared/api/client';
import type {
  CsvReconciliationResult,
  PayrollAdjustmentBody,
  PayrollAdjustmentsView,
  PayrollCsvType,
  PayrollEmployeeItem,
  PayrollMonthView,
  PayrollPreview,
  PayrollRefreshResult,
  PayrollRunView,
  PushSalaryResponseDto,
  PushSalaryResultItem,
} from '../types/payroll.types';

/** Every payroll route takes the month as YYYY-MM. */
const monthPath = (monthKey: string) => encodeURIComponent(monthKey.slice(0, 7));
const slipPath = (employeeId: number, monthKey: string) => `/payroll/${employeeId}/${monthPath(monthKey)}`;

export const payrollApi = {
  /** The saved month as it stands. Before the first Refresh, `run` is null and the list is empty. */
  getPayrollView: (month?: string) => {
    const params = month ? `?month=${encodeURIComponent(month)}` : '';
    return request<PayrollMonthView>(`/payroll${params}`);
  },

  /** Recalculates every draft, failed and on-hold slip of the month and saves them. */
  refreshMonth: (monthKey: string) =>
    request<PayrollRefreshResult>('/payroll/refresh', {
      method: 'POST',
      body: JSON.stringify({ month: monthKey }),
    }),

  closeMonth: (monthKey: string) =>
    request<{ run: PayrollRunView }>(`/payroll/${monthPath(monthKey)}/close`, { method: 'POST' }),

  getAdjustments: (employeeId: number, monthKey: string) =>
    request<PayrollAdjustmentsView>(`${slipPath(employeeId, monthKey)}/adjustments`),

  previewAdjustments: (employeeId: number, monthKey: string, body: PayrollAdjustmentBody) =>
    request<PayrollPreview>(`${slipPath(employeeId, monthKey)}/preview`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  saveAdjustments: (employeeId: number, monthKey: string, body: PayrollAdjustmentBody) =>
    request<PayrollEmployeeItem>(`${slipPath(employeeId, monthKey)}/adjustments`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  holdSlip: (employeeId: number, monthKey: string, reason: string) =>
    request<PayrollEmployeeItem>(`${slipPath(employeeId, monthKey)}/hold`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  releaseSlip: (employeeId: number, monthKey: string) =>
    request<PayrollEmployeeItem>(`${slipPath(employeeId, monthKey)}/release`, { method: 'POST' }),

  /** Built by the backend from the saved slips. */
  exportCsv: (monthKey: string, type: PayrollCsvType) =>
    fetchBlob(`/payroll/${monthPath(monthKey)}/export/${type}`),

  /** Pays the saved slips. Needs the admin's own step-up OTP: one code for the whole batch. */
  pushSalaryPayouts: (
    month: string,
    employeeIds: number[],
    challengeId: string,
    otp: string,
    mode: 'NEFT' | 'IMPS' = 'NEFT',
  ) =>
    request<PushSalaryResponseDto>('/payouts/push-salary', {
      method: 'POST',
      body: JSON.stringify({ month, employeeIds, mode, challengeId, otp }),
    }),

  pushSingleSalary: (
    employeeId: number,
    month: string,
    challengeId: string,
    otp: string,
    mode: 'NEFT' | 'IMPS' = 'NEFT',
  ) =>
    request<PushSalaryResultItem>('/payouts/push-single', {
      method: 'POST',
      body: JSON.stringify({ employeeId, month, mode, challengeId, otp }),
    }),

  requestPayoutOtp: () => {
    return request<{ challengeId: string; sentTo: string }>('/payouts/request-otp', {
      method: 'POST',
    });
  },

  pushLoanDisbursement: (
    loanId: number,
    challengeId: string,
    otp: string,
    mode = 'NEFT',
  ) => {
    return request<{
      loanId: number;
      employeeId: number;
      amount: number;
      payoutId: number;
      razorpayPayoutId: string | null;
      status: string;
      utr?: string | null;
    }>('/payouts/push-loan', {
      method: 'POST',
      body: JSON.stringify({ loanId, challengeId, otp, mode }),
    });
  },

  pushReimbursementDisbursement: (
    claimId: number,
    challengeId: string,
    otp: string,
    approvedAmount?: number,
    mode = 'NEFT',
  ) => {
    return request<{
      claimId: number;
      employeeId: number;
      amount: number;
      payoutId: number;
      razorpayPayoutId: string | null;
      status: string;
      utr?: string | null;
    }>('/payouts/push-reimbursement', {
      method: 'POST',
      body: JSON.stringify({ claimId, approvedAmount, challengeId, otp, mode }),
    });
  },

  importCsvReconciliation: (csvContent: string) => {
    return request<CsvReconciliationResult>('/payouts/import-csv', {
      method: 'POST',
      body: JSON.stringify({ csvContent }),
    });
  },
};
