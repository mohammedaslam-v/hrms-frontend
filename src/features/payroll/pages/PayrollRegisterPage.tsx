import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHero } from '../../../shared/ui/PageHero';
import { payrollApi } from '../api/payroll.api';
import type {
  PayrollCsvType,
  PayrollEmployeeItem,
  PayrollMonthView,
  PayrollRefreshError,
  PayrollRowStatus,
  PushSalaryResponseDto,
} from '../types/payroll.types';
import { PayrollKpiCards } from '../components/PayrollKpiCards';
import { BulkPushModal } from '../components/BulkPushModal';
import { CsvImportModal } from '../components/CsvImportModal';
import { BankAccountModal, RevealAccount } from '../../bank';
import { EditPayModal } from '../components/EditPayModal';
import { HoldReasonModal } from '../components/HoldReasonModal';
import { DisburseOtpModal } from '../../reimbursement/components/DisburseOtpModal';
import { formatInr } from '../../../shared/lib/format';
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField';

type StatusFilter = 'ALL' | PayrollRowStatus;
type EmploymentFilter = 'ALL' | 'active' | 'resigned';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'not_calculated', label: 'Not calculated' },
  { value: 'draft', label: 'Ready to pay' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'processing', label: 'Processing' },
  { value: 'paid', label: 'Paid' },
  { value: 'failed', label: 'Failed' },
];

const CHIP: Record<PayrollRowStatus, { label: string; bg: string; fg: string }> = {
  not_calculated: { label: 'Not calculated', bg: '#f1f5f9', fg: '#64748b' },
  draft: { label: 'Ready to pay', bg: '#e0f2fe', fg: '#0369a1' },
  on_hold: { label: 'On hold', bg: '#ede9fe', fg: '#6d28d9' },
  processing: { label: 'Processing', bg: '#fef3c7', fg: '#b45309' },
  paid: { label: 'Paid', bg: '#dcfce7', fg: '#15803d' },
  failed: { label: 'Failed', bg: '#fee2e2', fg: '#b91c1c' },
};

const isEditable = (s: PayrollRowStatus) => s === 'draft' || s === 'failed' || s === 'on_hold';
const hasBank = (e: PayrollEmployeeItem) => Boolean(e.accountNo && e.ifscCode);

/** Can go into a push right now: payable status, nothing blocking, bank on file. */
const isPushable = (e: PayrollEmployeeItem) =>
  (e.status === 'draft' || e.status === 'failed') && !e.payBlocker && hasBank(e);

/** What the OTP modal is authorizing. */
type PendingPush =
  | { kind: 'single'; employee: PayrollEmployeeItem; challengeId: string; sentTo: string }
  | { kind: 'bulk'; employees: PayrollEmployeeItem[]; mode: 'NEFT' | 'IMPS'; challengeId: string; sentTo: string };

/** 2026-11-20 → 20 Nov 2026 */
const formatDay = (value: string) => {
  const d = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatWhen = (value: string | null) => {
  if (!value) return '';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const PayrollRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [closing, setClosing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshErrors, setRefreshErrors] = useState<PayrollRefreshError[]>([]);
  const [pushResult, setPushResult] = useState<PushSalaryResponseDto | null>(null);
  const [viewData, setViewData] = useState<PayrollMonthView | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [employmentFilter, setEmploymentFilter] = useState<EmploymentFilter>('ALL');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showAllSalaries, setShowAllSalaries] = useState(false);

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [editingBankEmployee, setEditingBankEmployee] = useState<PayrollEmployeeItem | null>(null);
  const [editingPay, setEditingPay] = useState<PayrollEmployeeItem | null>(null);
  const [pendingPush, setPendingPush] = useState<PendingPush | null>(null);
  const [holdingEmployee, setHoldingEmployee] = useState<PayrollEmployeeItem | null>(null);

  const loadData = useCallback(async (monthKey?: string) => {
    try {
      setLoading(true);
      setError(null);
      const data = await payrollApi.getPayrollView(monthKey);
      setViewData(data);
      setSelectedMonth((prev) => prev || data.monthKey);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payroll');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void loadData(selectedMonth || undefined);
  }, [selectedMonth, loadData]);

  const changeMonth = (monthKey: string) => {
    setRefreshErrors([]);
    setPushResult(null);
    setNotice(null);
    setSelectedMonth(monthKey);
  };

  const reload = () => loadData(viewData?.monthKey);

  /** Puts one changed row back into the list without reloading the month. */
  const replaceRow = (row: PayrollEmployeeItem) => {
    setViewData((prev) =>
      prev ? { ...prev, employees: prev.employees.map((e) => (e.employeeId === row.employeeId ? row : e)) } : prev,
    );
  };

  const run = viewData?.run ?? null;
  const isClosed = run?.status === 'closed';
  // Server says salary payouts are switched off (SALARY_PUSH_ENABLED). The server refuses anyway.
  const payOff = viewData ? viewData.salaryPushEnabled === false : false;

  const handleRefresh = async () => {
    if (!viewData) return;
    try {
      setRefreshing(true);
      setError(null);
      setNotice(null);
      setPushResult(null);
      const data = await payrollApi.refreshMonth(viewData.monthKey);
      setViewData(data);
      setRefreshErrors(data.errors ?? []);
      setSelectedIds([]);
      setNotice(`Refreshed ${data.employees.length} people for ${data.monthLabel}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCloseMonth = async () => {
    if (!viewData || !run) return;
    if (!window.confirm(`Close ${viewData.monthLabel}? Nothing in this month can be edited, held or paid after this.`)) {
      return;
    }
    try {
      setClosing(true);
      setError(null);
      await payrollApi.closeMonth(viewData.monthKey);
      setNotice(`${viewData.monthLabel} is closed.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close the month');
    } finally {
      setClosing(false);
    }
  };

  /** Called from the reason dialog; errors are shown inside it. */
  const confirmHold = async (reason: string) => {
    if (!viewData || !holdingEmployee) return;
    const row = await payrollApi.holdSlip(holdingEmployee.employeeId, viewData.monthKey, reason);
    replaceRow(row);
    setSelectedIds((prev) => prev.filter((id) => id !== row.employeeId));
    setHoldingEmployee(null);
    setNotice(`${row.fullName}'s salary is on hold.`);
  };

  const handleRelease = async (emp: PayrollEmployeeItem) => {
    if (!viewData) return;
    try {
      setBusyId(emp.employeeId);
      setError(null);
      replaceRow(await payrollApi.releaseSlip(emp.employeeId, viewData.monthKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the slip');
    } finally {
      setBusyId(null);
    }
  };

  // Pushing money: always via a step-up OTP to the admin's own email.
  const startSinglePush = async (emp: PayrollEmployeeItem) => {
    try {
      setBusyId(emp.employeeId);
      setError(null);
      const otp = await payrollApi.requestPayoutOtp();
      setPendingPush({ kind: 'single', employee: emp, challengeId: otp.challengeId, sentTo: otp.sentTo });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the authorization code');
    } finally {
      setBusyId(null);
    }
  };

  const startBulkPush = async (mode: 'NEFT' | 'IMPS') => {
    const otp = await payrollApi.requestPayoutOtp();
    setPendingPush({
      kind: 'bulk',
      employees: selectedEmployeeItems,
      mode,
      challengeId: otp.challengeId,
      sentTo: otp.sentTo,
    });
  };

  const confirmPush = async (challengeId: string, otp: string) => {
    if (!viewData || !pendingPush) return;
    if (pendingPush.kind === 'single') {
      const res = await payrollApi.pushSingleSalary(pendingPush.employee.employeeId, viewData.month, challengeId, otp);
      setPushResult(null);
      setNotice(
        res.status === 'failed' || res.status === 'rejected'
          ? null
          : `Salary for ${res.fullName} sent to RazorpayX.`,
      );
      if (res.status === 'failed' || res.status === 'rejected') {
        setError(`Payout for ${res.fullName} failed: ${res.error ?? 'unknown reason'}`);
      }
    } else {
      const res = await payrollApi.pushSalaryPayouts(
        viewData.month,
        pendingPush.employees.map((e) => e.employeeId),
        challengeId,
        otp,
        pendingPush.mode,
      );
      setPushResult(res);
      setNotice(null);
    }
    setPendingPush(null);
    await reload();
  };

  const handleExport = async (type: PayrollCsvType) => {
    if (!viewData) return;
    try {
      setError(null);
      const blob = await payrollApi.exportCsv(viewData.monthKey, type);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type}_register_${viewData.monthKey}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const departments = useMemo(() => {
    if (!viewData?.employees) return [];
    return Array.from(new Set(viewData.employees.map((e) => e.department).filter(Boolean)));
  }, [viewData]);

  const filteredEmployees = useMemo(() => {
    if (!viewData?.employees) return [];
    const q = searchQuery.toLowerCase();
    return viewData.employees.filter((emp) => {
      const matchesSearch =
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q);
      const matchesDept = deptFilter === 'ALL' || emp.department === deptFilter;
      const matchesStatus = statusFilter === 'ALL' || emp.status === statusFilter;
      const matchesEmployment =
        employmentFilter === 'ALL' || (employmentFilter === 'resigned' ? emp.resigned : !emp.resigned);
      return matchesSearch && matchesDept && matchesStatus && matchesEmployment;
    });
  }, [viewData, searchQuery, deptFilter, statusFilter, employmentFilter]);

  const employmentCounts = useMemo(() => {
    const all = viewData?.employees ?? [];
    const resigned = all.filter((e) => e.resigned).length;
    return { active: all.length - resigned, resigned };
  }, [viewData]);

  const statusCounts = useMemo(() => {
    const counts: Partial<Record<PayrollRowStatus, number>> = {};
    for (const e of viewData?.employees ?? []) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return counts;
  }, [viewData]);

  const selectableEmployees = useMemo(
    () => (isClosed || payOff ? [] : filteredEmployees.filter(isPushable)),
    [filteredEmployees, isClosed, payOff],
  );

  // Why nobody can be ticked, so an empty selection is never a mystery.
  const selectAllWhyNot = isClosed
    ? 'This month is closed.'
    : payOff
      ? 'Salary payments are switched off for now, so nobody can be selected for payment.'
      : selectableEmployees.length === 0
        ? 'Nobody in this list can be paid right now (already paid, on hold, bank details missing, or not calculated).'
        : null;

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedIds(e.target.checked ? selectableEmployees.map((emp) => emp.employeeId) : []);
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const selectedEmployeeItems = (viewData?.employees ?? []).filter((e) => selectedIds.includes(e.employeeId));

  const notRefreshed = !loading && viewData !== null && run === null;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', paddingBottom: '60px' }}>
      <PageHero
        navKey="payroll"
        title="Payroll Register"
        eyebrow="Monthly salary, adjustments, statutory remittances and RazorpayX bank payouts"
      />

      {error && <Banner tone="bad" onDismiss={() => setError(null)}>{error}</Banner>}
      {notice && <Banner tone="good" onDismiss={() => setNotice(null)}>{notice}</Banner>}

      {refreshErrors.length > 0 && (
        <Banner tone="warn" onDismiss={() => setRefreshErrors([])}>
          <b>{refreshErrors.length} {refreshErrors.length === 1 ? 'person' : 'people'} could not be calculated:</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {refreshErrors.map((e) => (
              <li key={e.employeeId}>
                {e.name}: {e.message}
              </li>
            ))}
          </ul>
        </Banner>
      )}

      {pushResult && (
        <Banner tone={pushResult.totalFailed > 0 ? 'warn' : 'good'} onDismiss={() => setPushResult(null)}>
          <b>
            Sent {pushResult.totalSuccess} of {pushResult.totalRequested} to RazorpayX ({formatInr(pushResult.totalAmount)}).
          </b>
          {pushResult.totalFailed > 0 && (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {pushResult.items
                .filter((i) => i.status === 'failed' || i.status === 'rejected')
                .map((i) => (
                  <li key={i.employeeId}>
                    {i.fullName === 'Employee' ? `Employee #${i.employeeId}` : i.fullName}: {i.error ?? 'failed'}
                  </li>
                ))}
            </ul>
          )}
        </Banner>
      )}

      {payOff && (
        <Banner tone="info">
          <b>Salary payments are switched off for now.</b>{' '}
          {viewData?.salaryPushOffReason ?? ''}
        </Banner>
      )}

      {isClosed && run && (
        <Banner tone="info">
          <b>{viewData?.monthLabel} is closed</b>
          {run.closedAt ? ` on ${formatWhen(run.closedAt)}` : ''}
          {run.closedByName ? ` by ${run.closedByName}` : ''}. It can be viewed and exported, not changed.
        </Banner>
      )}

      {/* Top controls */}
      <div style={toolbar}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', flexWrap: 'wrap' }}>
          <div>
            <label style={fieldLabel}>Payroll Month</label>
            <select
              value={selectedMonth}
              onChange={(e) => changeMonth(e.target.value)}
              style={{ ...selectBox, fontSize: 14, fontWeight: 600, padding: '8px 12px' }}
            >
              {viewData?.availableMonths.map((m) => (
                <option key={m.monthKey} value={m.monthKey}>
                  {m.label} ({m.monthKey})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading || isClosed}
            title={isClosed ? 'This month is closed.' : 'Recalculate every slip not yet paid and save it'}
            style={{
              ...outlineBtn('#0284c7', '#f0f9ff'),
              cursor: refreshing || isClosed ? 'not-allowed' : 'pointer',
              opacity: isClosed ? 0.5 : 1,
            }}
          >
            {refreshing ? 'Refreshing…' : '⚡ Refresh'}
          </button>

          <div style={{ fontSize: '11.5px', color: 'var(--muted, #64748b)', paddingBottom: 9 }}>
            {run?.lastRefreshedAt
              ? `Last refreshed ${formatWhen(run.lastRefreshedAt)}${run.lastRefreshedByName ? ` by ${run.lastRefreshedByName}` : ''}`
              : 'Not refreshed yet'}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            disabled={selectedIds.length === 0 || isClosed || payOff}
            title={payOff ? 'Salary payments are switched off for now.' : undefined}
            style={{
              padding: '9px 18px',
              borderRadius: '8px',
              border: 'none',
              background: selectedIds.length > 0 ? '#0284c7' : '#cbd5e1',
              color: '#fff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed',
            }}
          >
            ⚡ Push Selected ({selectedIds.length})
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                selectedIds.length === selectableEmployees.length && selectableEmployees.length > 0
                  ? []
                  : selectableEmployees.map((emp) => emp.employeeId),
              )
            }
            disabled={selectableEmployees.length === 0}
            title={selectAllWhyNot ?? 'Ticks everyone in the list who can be paid now'}
            style={outlineBtn('#0284c7', '#f0f9ff', '#075985')}
          >
            {selectedIds.length === selectableEmployees.length && selectableEmployees.length > 0
              ? 'Clear selection'
              : `Select all payable (${selectableEmployees.length})`}
          </button>

          <button
            type="button"
            onClick={() => navigate('/salary-setup?tab=appraisals')}
            title="Appraisal history for everyone, with filters and download"
            style={outlineBtn('#6d28d9', '#f5f3ff', '#5b21b6')}
          >
            📈 Appraisal report
          </button>

          <button
            type="button"
            onClick={() => navigate('/tax-register')}
            title="Income tax (TDS) for everyone, with download"
            style={outlineBtn('#DC3E43', '#fef2f2', '#991b1b')}
          >
            🧾 Income tax report
          </button>

          <button
            type="button"
            onClick={() => navigate('/salary-setup')}
            title="Set or change salaries for many employees at once"
            style={outlineBtn('#0E9C93', '#f0fdfa', '#0f766e')}
          >
            ✎ Salary setup
          </button>

          <button type="button" onClick={() => setShowCsvModal(true)} style={outlineBtn('#16a34a', '#f0fdf4', '#166534')}>
            📂 Import Razorpay CSV
          </button>

          {run && !isClosed && (
            <button
              type="button"
              onClick={handleCloseMonth}
              disabled={!run.canClose || closing}
              title={
                run.canClose
                  ? 'Lock this month for good'
                  : 'Everyone must be calculated, and each slip paid or on hold, before closing'
              }
              style={{
                ...outlineBtn('#475569', '#fff', '#334155'),
                cursor: run.canClose ? 'pointer' : 'not-allowed',
                opacity: run.canClose ? 1 : 0.5,
              }}
            >
              {closing ? 'Closing…' : '🔒 Close month'}
            </button>
          )}

          <div style={{ display: 'flex', gap: '4px' }}>
            {(['salary', 'pf', 'pt', 'tds'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleExport(type)}
                disabled={!run}
                title={run ? `Download ${type.toUpperCase()} CSV` : 'Refresh the month first'}
                style={{ ...smallBtn, opacity: run ? 1 : 0.5, cursor: run ? 'pointer' : 'not-allowed' }}
              >
                📥 {type === 'salary' ? 'Salary' : type.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewData?.kpis && run && <PayrollKpiCards kpis={viewData.kpis} />}

      {notRefreshed ? (
        <div style={emptyCard}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>🧮</div>
          <b style={{ display: 'block', fontSize: 16, marginBottom: 6, color: 'var(--ink, #0f172a)' }}>
            {viewData?.monthLabel} hasn’t been calculated yet
          </b>
          <p style={{ margin: '0 0 16px', color: 'var(--muted, #64748b)', fontSize: 13.5 }}>
            Refresh works out everyone’s pay from attendance, leave and salary, and saves it. You can then edit, hold and pay.
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            style={{ ...outlineBtn('#0284c7', '#0284c7', '#fff'), padding: '10px 20px' }}
          >
            {refreshing ? 'Refreshing…' : `⚡ Refresh ${viewData?.monthLabel ?? ''}`}
          </button>
        </div>
      ) : (
        <>
          {/* Filter bar */}
          <div style={filterBar}>
            <input
              type="text"
              placeholder="Search by name, employee code, title…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...filterControl, flex: '1 1 260px', minWidth: 220, maxWidth: 380 }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                style={{ ...filterControl, width: 190 }}
                aria-label="Department"
              >
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={employmentFilter}
                onChange={(e) => setEmploymentFilter(e.target.value as EmploymentFilter)}
                style={{ ...filterControl, width: 190 }}
                aria-label="Active or resigned"
              >
                <option value="ALL">Active + Resigned ({employmentCounts.active + employmentCounts.resigned})</option>
                <option value="active">Active ({employmentCounts.active})</option>
                <option value="resigned">Resigned ({employmentCounts.resigned})</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                style={{ ...filterControl, width: 190 }}
                aria-label="Status"
              >
                {STATUS_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                    {f.value !== 'ALL' && statusCounts[f.value] ? ` (${statusCounts[f.value]})` : ''}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAllSalaries((v) => !v)}
                aria-label={showAllSalaries ? 'Hide all salary figures' : 'Show all salary figures'}
                style={{
                  ...smallBtn,
                  height: 36,
                  boxSizing: 'border-box',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  color: showAllSalaries ? 'var(--blue, #0284c7)' : 'var(--ink, #334155)',
                }}
              >
                <EyeToggleIcon visible={showAllSalaries} />
                <span>{showAllSalaries ? 'Hide Salaries' : 'Show Salaries'}</span>
              </button>

              <div style={{ fontSize: '13px', color: 'var(--muted, #64748b)', whiteSpace: 'nowrap' }}>
                Showing <b>{filteredEmployees.length}</b> of {viewData?.employees.length || 0}
              </div>
            </div>
          </div>

          {/* Table */}
          <div style={tableWrap}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--line, #e2e8f0)', color: 'var(--muted, #64748b)' }}>
                  <th style={{ ...th, width: 40 }}>
                    <input
                      type="checkbox"
                      aria-label="Select everyone who can be paid"
                      checked={
                        selectableEmployees.length > 0 &&
                        selectableEmployees.every((e) => selectedIds.includes(e.employeeId))
                      }
                      onChange={handleSelectAll}
                      disabled={selectableEmployees.length === 0}
                      title={selectAllWhyNot ?? 'Select everyone who can be paid'}
                    />
                  </th>
                  <th style={th}>Employee</th>
                  <th style={th}>Bank Details</th>
                  <th style={{ ...th, textAlign: 'right' }}>Gross Pay</th>
                  <th style={{ ...th, textAlign: 'right' }}>Deductions</th>
                  <th style={{ ...th, textAlign: 'right' }}>Net Pay</th>
                  <th style={th}>Status</th>
                  <th style={{ ...th, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={emptyCell}>
                      Loading payroll…
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={emptyCell}>
                      No employees match these filters.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <PayrollRow
                      key={emp.employeeId}
                      emp={emp}
                      monthKey={viewData?.monthKey ?? ''}
                      closed={isClosed}
                      payOff={payOff}
                      busy={busyId === emp.employeeId}
                      selected={selectedIds.includes(emp.employeeId)}
                      showAll={showAllSalaries}
                      onToggle={() => handleToggleSelect(emp.employeeId)}
                      onOpenProfile={() => navigate(`/pay/${emp.employeeId}?month=${viewData?.monthKey}`)}
                      onEditPay={() => setEditingPay(emp)}
                      onHold={() => setHoldingEmployee(emp)}
                      onRelease={() => handleRelease(emp)}
                      onPush={() => startSinglePush(emp)}
                      onEditBank={() => setEditingBankEmployee(emp)}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modals */}
      {showBulkModal && viewData && (
        <BulkPushModal
          monthLabel={viewData.monthLabel}
          selectedEmployees={selectedEmployeeItems}
          onConfirm={startBulkPush}
          onClose={() => setShowBulkModal(false)}
        />
      )}

      {pendingPush && (
        <DisburseOtpModal
          title={pendingPush.kind === 'bulk' ? 'Authorize salary batch' : 'Authorize salary payout'}
          beneficiaryName={
            pendingPush.kind === 'bulk'
              ? `${pendingPush.employees.length} employees`
              : pendingPush.employee.fullName
          }
          beneficiaryCode={pendingPush.kind === 'single' ? pendingPush.employee.employeeCode : undefined}
          department={pendingPush.kind === 'single' ? pendingPush.employee.department : null}
          amount={
            pendingPush.kind === 'bulk'
              ? pendingPush.employees.reduce((sum, e) => sum + e.netPay, 0)
              : pendingPush.employee.netPay
          }
          purposeText={`Salary ${viewData?.monthLabel ?? ''}${pendingPush.kind === 'bulk' ? ` · ${pendingPush.mode}` : ''}`}
          initialChallengeId={pendingPush.challengeId}
          maskedEmail={pendingPush.sentTo}
          onResendOtp={async () => (await payrollApi.requestPayoutOtp()).challengeId}
          onConfirm={confirmPush}
          onClose={() => setPendingPush(null)}
        />
      )}

      {editingPay && viewData && (
        <EditPayModal
          employeeId={editingPay.employeeId}
          monthKey={viewData.monthKey}
          monthLabel={viewData.monthLabel}
          onSaved={(row) => {
            replaceRow(row);
            // KPIs and totals moved too; fetch them quietly.
            void payrollApi.getPayrollView(viewData.monthKey).then(setViewData).catch(() => undefined);
          }}
          onClose={() => setEditingPay(null)}
        />
      )}

      {holdingEmployee && viewData && (
        <HoldReasonModal
          employeeName={holdingEmployee.fullName}
          monthLabel={viewData.monthLabel}
          onConfirm={confirmHold}
          onClose={() => setHoldingEmployee(null)}
        />
      )}

      {showCsvModal && (
        <CsvImportModal onSuccess={() => void reload()} onClose={() => setShowCsvModal(false)} />
      )}

      {editingBankEmployee && (
        <BankAccountModal
          employeeId={editingBankEmployee.employeeId}
          onChanged={() => void reload()}
          onClose={() => setEditingBankEmployee(null)}
        />
      )}
    </div>
  );
};

// ───────────────────────────── row ─────────────────────────────

interface PayrollRowProps {
  emp: PayrollEmployeeItem;
  monthKey: string;
  closed: boolean;
  /** Salary payouts switched off on the server. */
  payOff: boolean;
  busy: boolean;
  selected: boolean;
  showAll: boolean;
  onToggle: () => void;
  onOpenProfile: () => void;
  onEditPay: () => void;
  onHold: () => void;
  onRelease: () => void;
  onPush: () => void;
  onEditBank: () => void;
}

const PayrollRow: React.FC<PayrollRowProps> = ({
  emp,
  monthKey,
  closed,
  payOff,
  busy,
  selected,
  showAll,
  onToggle,
  onOpenProfile,
  onEditPay,
  onHold,
  onRelease,
  onPush,
  onEditBank,
}) => {
  const calculated = emp.status !== 'not_calculated';
  const bank = hasBank(emp);
  const pushable = !closed && !payOff && isPushable(emp);
  const f = emp.figures;
  const extras = f ? f.incentive + f.bonus + f.otherEarnings.reduce((a, b) => a + b.amount, 0) : 0;
  const masked = (id: string, value: string, label: string) => (
    <MaskedValue key={`${id}-${emp.employeeId}-${showAll}`} value={value} label={`${label} for ${emp.fullName}`} defaultVisible={showAll} />
  );

  return (
    <tr style={{ borderBottom: '1px solid var(--line, #f1f5f9)', background: selected ? '#f0f9ff' : 'transparent' }}>
      <td style={td}>
        <input
          type="checkbox"
          aria-label={`Select ${emp.fullName}`}
          checked={selected}
          onChange={onToggle}
          disabled={!pushable}
          title={pushable ? undefined : payOff ? 'Salary payments are switched off for now.' : emp.payBlocker ?? (bank ? undefined : 'Bank details missing')}
        />
      </td>

      <td style={td}>
        <div onClick={onOpenProfile} style={{ fontWeight: 700, color: 'var(--ink, #0f172a)', cursor: 'pointer' }}>
          {emp.fullName}
        </div>
        <div style={{ fontSize: '11.5px', color: 'var(--muted, #64748b)' }}>
          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0284c7' }}>{emp.employeeCode}</span> ·{' '}
          {emp.designation} · {emp.department}
        </div>
        {emp.resigned && emp.dateOfLeaving && (
          <span style={resignedTag} title="Last working day has passed">
            Resigned · last day {formatDay(emp.dateOfLeaving)}
          </span>
        )}
      </td>

      <td style={td}>
        {bank ? (
          <div>
            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
              <span>{emp.bankName || 'Bank'} ·</span>
              <RevealAccount employeeId={emp.employeeId} masked={emp.accountNo} style={{ fontSize: '12px' }} />
            </div>
            <div style={{ fontSize: '11px', color: 'var(--muted, #64748b)', fontFamily: 'monospace' }}>IFSC: {emp.ifscCode}</div>
            {emp.bankChange && (
              <button
                type="button"
                onClick={onEditBank}
                title={
                  emp.bankChange.onHold
                    ? `Changed ${emp.bankChange.changedAt.slice(0, 16)} by ${emp.bankChange.changedByName ?? 'unknown'}. Payable after ${emp.bankChange.holdUntil.slice(0, 16)} unless another admin approves.`
                    : `Changed ${emp.bankChange.changedAt.slice(0, 16)} by ${emp.bankChange.changedByName ?? 'unknown'}${emp.bankChange.approvedByName ? `, approved by ${emp.bankChange.approvedByName}` : ''}.`
                }
                style={{
                  marginTop: 4,
                  border: `1px solid ${emp.bankChange.onHold ? '#f59e0b' : '#cbd5e1'}`,
                  background: emp.bankChange.onHold ? '#fffbeb' : '#f8fafc',
                  color: emp.bankChange.onHold ? '#92400e' : '#475569',
                  borderRadius: 999,
                  padding: '1px 8px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {emp.bankChange.onHold
                  ? emp.bankChange.canApprove
                    ? 'Bank changed: waiting · Review'
                    : 'Bank changed: waiting'
                  : 'Bank changed this cycle'}
              </button>
            )}
          </div>
        ) : (
          <button type="button" onClick={onEditBank} style={warnBtn}>
            ⚠️ Add Bank Details
          </button>
        )}
      </td>

      {calculated ? (
        <>
          <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>
            {masked('gross', formatInr(emp.gross), 'Gross pay')}
            <div style={subLine}>
              Basic: {masked('basic', formatInr(emp.basic), 'Basic pay')}
              {emp.lopDays > 0 && ` · ${emp.lopDays} LOP`}
              {emp.lopOverridden && (
                <span title="HR changed the LOP days" style={{ color: '#6d28d9', fontWeight: 700 }}>
                  {' '}✎
                </span>
              )}
            </div>
            {extras > 0 && (
              <div style={{ ...subLine, color: '#15803d', fontWeight: 500 }}>
                Incentive/bonus +{masked('extra', formatInr(extras), 'Incentive and bonus')}
              </div>
            )}
            {emp.arrears !== 0 && (
              <div style={{ ...subLine, fontWeight: 500, color: emp.arrears > 0 ? '#15803d' : '#b91c1c' }}>
                {emp.arrears > 0 ? 'Arrears +' : 'Recovery −'}
                {masked('arr', formatInr(Math.abs(emp.arrears)), 'Arrears')}
              </div>
            )}
          </td>

          <td style={{ ...td, textAlign: 'right', color: '#b91c1c' }}>
            {masked('ded', `−${formatInr(emp.totalDeductions)}`, 'Deductions')}
            <div style={subLine}>
              PF: {masked('pf', formatInr(emp.employeePf), 'PF')} · TDS: {masked('tds', formatInr(emp.tds), 'TDS')}
              {emp.loanEmi > 0 && <> · EMI: {masked('emi', formatInr(emp.loanEmi), 'EMI')}</>}
            </div>
          </td>

          <td style={{ ...td, textAlign: 'right' }}>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#0284c7' }}>
              {masked('net', formatInr(emp.netPay), 'Net pay')}
            </div>
          </td>
        </>
      ) : (
        <td colSpan={3} style={{ ...td, textAlign: 'center', color: 'var(--muted, #64748b)', fontSize: 12.5 }}>
          Not calculated. Refresh the month.
        </td>
      )}

      <td style={td}>
        <StatusChip status={emp.status} />
        {emp.adjustmentCount > 0 && (
          <div style={{ ...subLine, color: '#6d28d9' }}>
            {emp.adjustmentCount} edit{emp.adjustmentCount === 1 ? '' : 's'}
          </div>
        )}
        {emp.status === 'paid' && emp.utr && (
          <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#166534', marginTop: 3 }}>UTR: {emp.utr}</div>
        )}
        {emp.status === 'failed' && emp.failureReason && (
          <div style={{ fontSize: '10.5px', color: '#991b1b', marginTop: 2, maxWidth: 160, wordBreak: 'break-word' }}>
            {emp.failureReason}
          </div>
        )}
        {emp.status === 'on_hold' && emp.hold && (
          <div
            style={{ fontSize: '10.5px', color: '#5b21b6', marginTop: 3, maxWidth: 180, wordBreak: 'break-word' }}
            title={`Held${emp.hold.byName ? ` by ${emp.hold.byName}` : ''}${emp.hold.at ? ` on ${formatWhen(emp.hold.at)}` : ''}`}
          >
            <b>Reason:</b> {emp.hold.reason}
            {emp.hold.byName && <div style={{ color: 'var(--muted, #64748b)' }}>by {emp.hold.byName}</div>}
          </div>
        )}
        {calculated && emp.payBlocker && (emp.status === 'draft' || emp.status === 'failed') && (
          <div style={{ fontSize: '10.5px', color: '#b45309', marginTop: 2, maxWidth: 160 }}>{emp.payBlocker}</div>
        )}
      </td>

      <td style={{ ...td, textAlign: 'right' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          {!closed && emp.status === 'draft' && (
            <button
              type="button"
              onClick={onPush}
              disabled={busy || !pushable}
              title={!bank ? 'Bank details missing' : emp.payBlocker ?? 'Pay this slip'}
              style={solidBtn(pushable ? '#0284c7' : '#cbd5e1', pushable && !busy)}
            >
              Pay
            </button>
          )}
          {!closed && emp.status === 'failed' && (
            <button
              type="button"
              onClick={onPush}
              disabled={busy || !pushable}
              title={!bank ? 'Bank details missing' : emp.payBlocker ?? 'Try the payout again'}
              style={solidBtn(pushable ? '#b91c1c' : '#cbd5e1', pushable && !busy)}
            >
              Retry
            </button>
          )}
          {!closed && isEditable(emp.status) && (
            <button type="button" onClick={onEditPay} disabled={busy} style={rowBtn}>
              Edit
            </button>
          )}
          {calculated && (closed || !isEditable(emp.status)) && (
            <button type="button" onClick={onEditPay} style={rowBtn} title="See the adjustments on this slip">
              View
            </button>
          )}
          {!closed && (emp.status === 'draft' || emp.status === 'failed') && (
            <button type="button" onClick={onHold} disabled={busy} style={rowBtn} title="Leave this person out of payment for now">
              Hold
            </button>
          )}
          {!closed && emp.status === 'on_hold' && (
            <button type="button" onClick={onRelease} disabled={busy} style={rowBtn}>
              Release
            </button>
          )}
          <button type="button" onClick={onEditBank} title="Bank account: view, change, history" style={rowBtn}>
            🏦
          </button>
          <a
            href={`/pay/${emp.employeeId}?month=${monthKey}`}
            onClick={(e) => {
              e.preventDefault();
              onOpenProfile();
            }}
            style={{ ...rowBtn, textDecoration: 'none', display: 'inline-block' }}
          >
            Slip
          </a>
        </div>
      </td>
    </tr>
  );
};

const StatusChip: React.FC<{ status: PayrollRowStatus }> = ({ status }) => {
  const c = CHIP[status];
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 8px',
        borderRadius: 6,
        background: c.bg,
        color: c.fg,
        fontSize: 11,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {c.label}
    </span>
  );
};

const BANNER_TONES = {
  bad: { bg: '#fef2f2', border: '#fecaca', fg: '#b91c1c' },
  warn: { bg: '#fffbeb', border: '#fde68a', fg: '#92400e' },
  good: { bg: '#f0fdf4', border: '#bbf7d0', fg: '#166534' },
  info: { bg: '#f1f5f9', border: '#cbd5e1', fg: '#334155' },
} as const;

const Banner: React.FC<{ tone: keyof typeof BANNER_TONES; onDismiss?: () => void; children: React.ReactNode }> = ({
  tone,
  onDismiss,
  children,
}) => {
  const t = BANNER_TONES[tone];
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      style={{
        padding: '12px 16px',
        background: t.bg,
        border: `1px solid ${t.border}`,
        borderRadius: 10,
        color: t.fg,
        fontSize: 13.5,
        marginBottom: 16,
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        alignItems: 'flex-start',
      }}
    >
      <div>{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          style={{ background: 'none', border: 'none', color: t.fg, cursor: 'pointer', fontSize: 14, padding: 0 }}
        >
          ✕
        </button>
      )}
    </div>
  );
};

// ───────────────────────────── styles ─────────────────────────────

const toolbar: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: '14px',
  padding: '18px 24px',
  marginBottom: '20px',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: '16px',
};

const fieldLabel: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  textTransform: 'uppercase',
  color: 'var(--muted, #64748b)',
  marginBottom: '4px',
};

const selectBox: React.CSSProperties = {
  padding: '7px 10px',
  borderRadius: '6px',
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: '12.5px',
  color: 'var(--ink, #0f172a)',
};

/** Search box and the two dropdowns: one height, fixed widths (overrides the global full-width select style). */
const filterControl: React.CSSProperties = {
  ...selectBox,
  height: 36,
  boxSizing: 'border-box',
  padding: '0 12px',
  margin: 0,
  fontSize: 13,
  flex: 'none',
};

const outlineBtn = (border: string, bg: string, fg = border): React.CSSProperties => ({
  padding: '8px 14px',
  borderRadius: '8px',
  border: `1px solid ${border}`,
  background: bg,
  color: fg,
  fontSize: '13px',
  fontWeight: 700,
  cursor: 'pointer',
});

const smallBtn: React.CSSProperties = {
  padding: '7px 10px',
  borderRadius: '6px',
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
};

const filterBar: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderBottom: 'none',
  borderRadius: '12px 12px 0 0',
  padding: '14px 20px',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
};

const tableWrap: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: '0 0 12px 12px',
  overflowX: 'auto',
};

const emptyCard: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px dashed var(--line, #cbd5e1)',
  borderRadius: 14,
  padding: '48px 24px',
  textAlign: 'center',
};

const th: React.CSSProperties = { padding: '12px 16px', fontWeight: 700 };
const td: React.CSSProperties = { padding: '14px 16px', verticalAlign: 'top' };
const emptyCell: React.CSSProperties = { padding: '40px', textAlign: 'center', color: 'var(--muted, #64748b)' };
const subLine: React.CSSProperties = { fontSize: '11px', color: 'var(--muted, #64748b)', fontWeight: 400 };

const resignedTag: React.CSSProperties = {
  display: 'inline-block',
  marginTop: 4,
  padding: '1px 8px',
  borderRadius: 999,
  border: '1px solid #fecaca',
  background: '#fef2f2',
  color: '#b91c1c',
  fontSize: '10.5px',
  fontWeight: 700,
};

const rowBtn: React.CSSProperties = {
  padding: '5px 9px',
  borderRadius: '6px',
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  color: 'var(--ink, #334155)',
  fontSize: '11.5px',
  fontWeight: 600,
  cursor: 'pointer',
};

const solidBtn = (bg: string, enabled: boolean): React.CSSProperties => ({
  padding: '5px 10px',
  borderRadius: '6px',
  border: 'none',
  background: bg,
  color: '#fff',
  fontSize: '11.5px',
  fontWeight: 700,
  cursor: enabled ? 'pointer' : 'not-allowed',
});

const warnBtn: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: '4px',
  border: '1px dashed #f59e0b',
  background: '#fffbeb',
  color: '#b45309',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
};
