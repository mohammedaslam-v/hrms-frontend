import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHero } from '../../../shared/ui/PageHero'
import { Pagination, usePage } from '../../../shared/ui/Pagination'
import { DeleteLeaveModal } from '../components/DeleteLeaveModal'
import { EditApprovedLeaveModal } from '../components/EditApprovedLeaveModal'
import { approvalsApi } from '../leave.api'
import {
  HALF_DAY_LABEL,
  type ApprovalsView,
  type LeaveRequest,
  type LeaveStatus,
  type PendingApproval,
} from '../leave.types'
import { fmtShort } from '../../../shared/lib/date'

import { CustomSelect, type CustomSelectOption } from '../../../shared/ui/CustomSelect'
import { employeeFormApi } from '../../employees/api/employee-form.api'

const STATUS_CLASS: Record<LeaveStatus, string> = {
  Approved: 'c-in',
  Pending: 'c-pend',
  Rejected: 'c-abs',
  Cancelled: 'c-out',
}

type Tab = 'pending' | 'balances' | 'log'
type StatusFilter = 'all' | 'requested' | 'approved' | 'rejected' | 'cancelled'

const STATUS_OPTIONS: CustomSelectOption<StatusFilter>[] = [
  { value: 'all', label: 'All Statuses', dotColor: '#94a3b8' },
  { value: 'requested', label: 'Requested', dotColor: '#f59e0b' },
  { value: 'approved', label: 'Approved', dotColor: '#10b981' },
  { value: 'rejected', label: 'Rejected', dotColor: '#ef4444' },
  { value: 'cancelled', label: 'Cancelled', dotColor: '#a8a29e' },
]

function formatSeniorApproverLabel(
  department?: string | null,
  grandManagerName?: string | null,
  short = false,
): string {
  const dept = (department ?? '').trim().toLowerCase()
  const base = short ? 'Senior Mgr' : 'Senior Manager'
  const mgrPart = grandManagerName ? `${base} (${grandManagerName})` : base
  if (dept === 'sales') return `${mgrPart} / Admin / Rhea`
  if (dept === 'tsm' && !grandManagerName) return `${base} (Jasprakash) / Admin`
  return `${mgrPart} / Admin`
}

export function LeaveApprovalsPage() {
  const [view, setView] = useState<ApprovalsView | null>(null)
  const [tab, setTab] = useState<Tab>('pending')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [decidingId, setDecidingId] = useState<number | null>(null)
  const [actionConfirmation, setActionConfirmation] = useState<{
    item: PendingApproval
    decision: 'Approved' | 'Rejected'
  } | null>(null)
  const [editingLeave, setEditingLeave] = useState<(LeaveRequest & { employeeName: string }) | null>(null)
  const [deletingLeave, setDeletingLeave] = useState<(LeaveRequest & { employeeName: string }) | null>(null)

  const load = useCallback(async () => {
    try {
      const next = await approvalsApi.get()
      setView(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load approvals.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  const decide = async (id: number, decision: 'Approved' | 'Rejected') => {
    setDecidingId(id)
    setError(null)
    try {
      const result = await approvalsApi.decide(id, decision)
      setView(result.view)
      // The conversion to loss of pay is never silent — the approver is told.
      setNotice(result.message)
      setActionConfirmation(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record that decision.')
    } finally {
      setDecidingId(null)
    }
  }

  const [search, setSearch] = useState('')
  const [managerFilter, setManagerFilter] = useState<string>('all')
  const [metaManagers, setMetaManagers] = useState<string[]>([])
  const q = search.trim().toLowerCase()

  useEffect(() => {
    let active = true
    employeeFormApi
      .fetchMeta()
      .then((meta) => {
        if (active && meta?.managers) {
          const names = meta.managers
            .filter((m) => {
              const des = (m.designation || '').toLowerCase()
              return (
                des.includes('manager') ||
                des.includes('lead') ||
                des.includes('head') ||
                des.includes('director') ||
                des.includes('vp') ||
                des.includes('chief') ||
                des.includes('founder')
              )
            })
            .map((m) => m.name.trim())
            .filter(Boolean)
          setMetaManagers(names)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const managerOptions = useMemo<CustomSelectOption<string>[]>(() => {
    const set = new Set<string>()
    let hasUnassigned = false

    // 1. All managers in the company from backend approvals view
    if (view?.allManagers) {
      for (const m of view.allManagers) {
        const name = (m || '').trim()
        if (name) set.add(name)
      }
    }

    // 2. Managers from metadata
    for (const m of metaManagers) {
      if (m && m.trim()) set.add(m.trim())
    }

    // 3. Managers present in pending approvals
    if (view?.pending) {
      for (const p of view.pending) {
        const name = (p.directManagerName || p.managerName || '').trim()
        if (name) {
          set.add(name)
        } else {
          hasUnassigned = true
        }
      }
    }

    // 4. Managers present in all requests log
    if (view?.log) {
      for (const l of view.log) {
        const name = (l.directManagerName || (l as any).managerName || '').trim()
        if (name) {
          set.add(name)
        } else {
          hasUnassigned = true
        }
      }
    }

    const sorted = Array.from(set).sort((a, b) => a.localeCompare(b))
    const opts: CustomSelectOption<string>[] = [
      { value: 'all', label: 'All managers' },
      ...sorted.map((m) => ({ value: m, label: m })),
    ]

    if (hasUnassigned && set.size > 0) {
      opts.push({ value: '__none__', label: 'No manager / Direct' })
    }

    return opts
  }, [view?.allManagers, metaManagers, view?.pending, view?.log])

  useEffect(() => {
    if (managerFilter !== 'all' && !managerOptions.some((o) => o.value === managerFilter)) {
      setManagerFilter('all')
    }
  }, [managerOptions, managerFilter])

  const filteredPending = useMemo(() => {
    let list = view?.pending ?? []
    if (managerFilter !== 'all') {
      list = list.filter((p) => {
        const mgr = (p.directManagerName || p.managerName || '').trim()
        if (managerFilter === '__none__') {
          return !mgr
        }
        return mgr.toLowerCase() === managerFilter.toLowerCase()
      })
    }
    if (!q) return list
    return list.filter(
      (p) =>
        p.employeeName.toLowerCase().includes(q) ||
        p.employeeCode.toLowerCase().includes(q) ||
        (p.designation && p.designation.toLowerCase().includes(q)) ||
        ((p.directManagerName || p.managerName) &&
          (p.directManagerName || p.managerName)!.toLowerCase().includes(q)),
    )
  }, [view?.pending, managerFilter, q])

  const filteredBalances = useMemo(() => {
    const list = view?.balances ?? []
    if (!q) return list
    return list.filter(
      (b) =>
        b.employeeName.toLowerCase().includes(q) ||
        b.employeeCode.toLowerCase().includes(q) ||
        (b.designation && b.designation.toLowerCase().includes(q)),
    )
  }, [view?.balances, q])

  const filteredLog = useMemo(() => {
    let list = view?.log ?? []
    if (managerFilter !== 'all') {
      list = list.filter((r) => {
        const mgr = (r.directManagerName || (r as any).managerName || '').trim()
        if (managerFilter === '__none__') {
          return !mgr
        }
        return mgr.toLowerCase() === managerFilter.toLowerCase()
      })
    }
    if (statusFilter !== 'all') {
      list = list.filter((r) => {
        const s = (r.status ?? '').toLowerCase()
        if (statusFilter === 'requested') return s === 'pending' || s === 'requested'
        if (statusFilter === 'approved') return s === 'approved'
        if (statusFilter === 'rejected') return s === 'rejected'
        if (statusFilter === 'cancelled') return s === 'cancelled'
        return true
      })
    }
    if (dateFrom || dateTo) {
      list = list.filter((r) => {
        const from = (r.fromDate ?? '').slice(0, 10)
        const to = (r.toDate ?? r.fromDate ?? '').slice(0, 10)
        const minDate = from <= to ? from : to
        const maxDate = from <= to ? to : from
        return (!dateTo || minDate <= dateTo) && (!dateFrom || maxDate >= dateFrom)
      })
    }
    if (!q) return list
    return list.filter(
      (r) =>
        r.employeeName.toLowerCase().includes(q) ||
        r.ref.toLowerCase().includes(q) ||
        (r.reason && r.reason.toLowerCase().includes(q)) ||
        ((r.directManagerName || (r as any).managerName) &&
          (r.directManagerName || (r as any).managerName)!.toLowerCase().includes(q)),
    )
  }, [view?.log, managerFilter, statusFilter, dateFrom, dateTo, q])

  // Called before the early returns below — hooks cannot sit behind a branch.
  const pendingPage = usePage(filteredPending)
  const balancesPage = usePage(filteredBalances)
  const logPage = usePage(filteredLog)

  if (loading) return <div className="boot">Loading approvals…</div>

  if (!view) {
    return (
      <div className="page">
        <div className="notice bad">{error ?? 'Could not load approvals.'}</div>
      </div>
    )
  }

  const { pending, policy, teamSize } = view

  return (
    <div className="page">
      <PageHero
        navKey="leave"
        eyebrow={
          view.isAdmin
            ? `${pending.length} awaiting decision · Company-wide leave approvals`
            : `${pending.length} awaiting your decision · ${teamSize} in your team`
        }
      />

      {error && (
        <div className="notice bad" style={{ marginBottom: 16 }} role="alert">
          {error}
        </div>
      )}
      {!error && notice && (
        <div className="notice blue" style={{ marginBottom: 16 }} role="status">
          {notice}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 18,
          flexWrap: 'wrap',
        }}
      >
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button
            className={`tab${tab === 'pending' ? ' on' : ''}`}
            onClick={() => {
              setTab('pending')
              setManagerFilter('all')
            }}
          >
            Approvals <span className="n">{managerFilter !== 'all' || q ? filteredPending.length : pending.length}</span>
          </button>
          <button
            className={`tab${tab === 'balances' ? ' on' : ''}`}
            onClick={() => {
              setTab('balances')
              setManagerFilter('all')
            }}
          >
            Balances
          </button>
          <button
            className={`tab${tab === 'log' ? ' on' : ''}`}
            onClick={() => {
              setTab('log')
              setManagerFilter('all')
            }}
          >
            All requests
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {/* Manager Filter */}
          {(tab === 'pending' || tab === 'log') && managerOptions.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <label
                htmlFor="managerFilter"
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: 'var(--muted2, #64748b)',
                  margin: 0,
                  textTransform: 'none',
                  letterSpacing: 'normal',
                  whiteSpace: 'nowrap',
                }}
              >
                Manager:
              </label>
              <CustomSelect
                id="managerFilter"
                ariaLabel="Filter by manager"
                value={managerFilter}
                onChange={(val) => setManagerFilter(val)}
                options={managerOptions}
                variant="pill"
                size="md"
                minWidth={160}
              />
            </div>
          )}

          {tab === 'log' && (
            <>
              {/* Status Filter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label
                  htmlFor="statusFilter"
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: 'var(--muted2, #64748b)',
                    margin: 0,
                    textTransform: 'none',
                    letterSpacing: 'normal',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Status:
                </label>
                <CustomSelect
                  id="statusFilter"
                  ariaLabel="Filter by status"
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val)}
                  options={STATUS_OPTIONS}
                  variant="pill"
                  size="md"
                  minWidth={135}
                />
              </div>

              {/* Date range: a request shows if any of its days fall inside. */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: 'var(--muted2, #64748b)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Date:
                </span>
                <DateBox id="dateFrom" label="From date" value={dateFrom} max={dateTo || undefined} onChange={setDateFrom} />
                <span style={{ fontSize: 13, color: 'var(--muted, #94a3b8)' }}>to</span>
                <DateBox id="dateTo" label="To date" value={dateTo} min={dateFrom || undefined} onChange={setDateTo} />
              </div>
            </>
          )}

          {/* Search Field on extreme right */}
          <div style={{ position: 'relative', width: 260, maxWidth: '100%', flexShrink: 0 }}>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--muted2, #64748b)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name..."
              aria-label="Search by name"
              style={{
                width: '100%',
                padding: '7px 28px 7px 32px',
                borderRadius: 99,
                border: '1px solid var(--line, #e2e8f0)',
                backgroundColor: '#fff',
                fontSize: 13,
                fontFamily: "'Inter', sans-serif",
                outline: 'none',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                color: 'var(--ink, #0f172a)',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                title="Clear search"
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--muted, #94a3b8)',
                  cursor: 'pointer',
                  fontSize: 16,
                  lineHeight: 1,
                  padding: '2px 4px',
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {tab === 'pending' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <h3 style={{ margin: 0 }}>
              Pending approvals
              {(managerFilter !== 'all' || q) && (
                <span
                  className="sub"
                  style={{
                    fontSize: 13,
                    fontWeight: 400,
                    color: 'var(--muted2, #64748b)',
                    marginLeft: 8,
                  }}
                >
                  · {filteredPending.length} of {pending.length} shown
                </span>
              )}
            </h3>
            {managerFilter !== 'all' && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setManagerFilter('all')}
                style={{ padding: '3px 8px', fontSize: 12 }}
              >
                Clear manager filter
              </button>
            )}
          </div>
          <div className="scroll">
            {/* The decision buttons stay pinned to the right edge, so a manager
                never has to scroll the table to act on a row. */}
            <table className="sticky-actions">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Manager</th>
                  <th>Type</th>
                  <th>From</th>
                  <th>To</th>
                  <th className="num-col">Days</th>
                  <th>Reason</th>
                  <th>Applied</th>
                  <th className="num-col">Balance after</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredPending.length === 0 ? (
                  <tr>
                    <td colSpan={10}>
                      <div className="empty">
                        <b>{q || managerFilter !== 'all' ? 'No matching leave requests' : 'Nothing waiting on you'}</b>
                        {q || managerFilter !== 'all'
                          ? `No pending requests match the current filters. Try resetting the filters or clearing the search.`
                          : 'Decided requests move to the All requests tab.'}
                      </div>
                    </td>
                  </tr>
                ) : (
                  pendingPage.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="stack">
                          <b>{p.employeeName}</b>
                          <span>{p.designation ?? p.employeeCode}</span>
                          {p.isTwoLevel && (
                            <div style={{ marginTop: 3 }}>
                              {p.directApproval || p.seniorApproval ? (
                                <span
                                  className="chip"
                                  style={{ background: '#dbeafe', color: '#1e40af', fontSize: 11, padding: '2px 6px' }}
                                  title={`1 of 2 approved by ${p.directApproval?.name || p.seniorApproval?.name}`}
                                >
                                  1/2 approved
                                </span>
                              ) : (
                                <span
                                  className="chip"
                                  style={{ background: '#fef3c7', color: '#92400e', fontSize: 11, padding: '2px 6px' }}
                                  title="Requires direct manager and senior manager/admin approvals"
                                >
                                  2-level (0/2)
                                </span>
                              )}
                              <div className="hint" style={{ fontSize: 11, marginTop: 1 }}>
                                {p.awaitingApproval === 'direct'
                                  ? `Waiting on: Direct Mgr${p.directManagerName ? ` (${p.directManagerName})` : ''}`
                                  : p.awaitingApproval === 'senior'
                                  ? `Waiting on: ${formatSeniorApproverLabel(p.department, p.grandManagerName, true)}`
                                  : `Waiting on: Direct Mgr & ${formatSeniorApproverLabel(p.department, p.grandManagerName, true)}`}
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <b>{p.directManagerName || p.managerName || '—'}</b>
                      </td>
                      <td>
                        <span className={`chip ${p.leaveType === 'Unpaid' ? 'c-abs' : 'c-leave'}`}>
                          {p.leaveType}
                        </span>
                        {p.holidayName && <div className="hint">{p.holidayName}</div>}
                        {/* A half day says which half, so the approver knows the cover needed. */}
                        {p.isHalfDay && p.halfDaySession && (
                          <div className="hint">{HALF_DAY_LABEL[p.halfDaySession]}</div>
                        )}
                      </td>
                      <td>{fmtShort(p.fromDate)}</td>
                      <td>{fmtShort(p.toDate)}</td>
                      <td className="num-col">
                        <b>{p.days}</b>
                      </td>
                      <td className="wrap">{p.reason}</td>
                      <td>{fmtShort(p.appliedOn)}</td>
                      <td className="num-col">
                        {/* Showing the consequence before the decision, not after */}
                        <b>{p.balanceAfter}</b>
                        {p.unpaidDays > 0 && (
                          <div className="hint" style={{ color: 'var(--red)' }}>
                            {p.unpaidDays} would be loss of pay
                          </div>
                        )}
                        {p.createsLossOfPay && (
                          <span className="chip c-abs" style={{ marginTop: 4 }}>
                            Costs pay
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {p.hasViewerApproved ? (
                            <div style={{ textAlign: 'center' }}>
                              <span
                                className="chip c-in"
                                style={{ fontSize: 11.5, padding: '3px 8px', display: 'inline-block' }}
                              >
                                ✓ Approved (1/2)
                              </span>
                              <div className="hint" style={{ fontSize: 11, marginTop: 2 }}>
                                Awaiting 2nd approver
                              </div>
                            </div>
                          ) : (
                            <>
                              <button
                                className="btn success sm"
                                onClick={() => setActionConfirmation({ item: p, decision: 'Approved' })}
                                disabled={decidingId === p.id}
                              >
                                {decidingId === p.id ? '…' : 'Approve'}
                              </button>
                              <button
                                className="btn ghost sm"
                                onClick={() => setActionConfirmation({ item: p, decision: 'Rejected' })}
                                disabled={decidingId === p.id}
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={pendingPage} unit="requests" />
          <div className="notice blue mt">
            Every employee is credited {policy.leavePerMonth} leaves on the 1st of each month —{' '}
            {policy.annualEntitlement} for the year {policy.leaveYear}.
            {policy.carryCap === 0 && ' Unused leave does not carry into the next year.'} Approving
            beyond the balance records the shortfall as loss of pay, deducted from that month's
            salary. Each month is settled on its own, so the credits that follow are unaffected.
            Optional holidays (up to 3 a year) are paid and never taken from this balance.
          </div>
        </div>
      )}

      {tab === 'balances' && (
        <div className="card">
          <h3>
            {view.isAdmin && teamSize === 0 ? 'Applicant balances' : 'Team balances'}{' '}
            <span className="sub">· {policy.leaveYear}</span>
          </h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Member</th>
                  <th className="num-col">Opening</th>
                  <th className="num-col">Credited</th>
                  <th className="num-col">Taken</th>
                  <th className="num-col">Pending</th>
                  <th className="num-col">LOP</th>
                  <th className="num-col">Balance</th>
                  <th>Last leave</th>
                </tr>
              </thead>
              <tbody>
                {filteredBalances.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className="empty">
                        <b>{q ? 'No matching members' : 'No balance records'}</b>
                        {q ? `No team members match "${search}".` : ''}
                      </div>
                    </td>
                  </tr>
                ) : (
                  balancesPage.items.map((b) => (
                  <tr key={b.employeeId}>
                    <td>
                      <span className="tag">{b.employeeCode}</span>
                    </td>
                    <td>{b.employeeName}</td>
                    <td className="num-col">{b.opening}</td>
                    <td className="num-col">{b.credited}</td>
                    <td className="num-col">
                      <b>{b.taken}</b>
                    </td>
                    <td className="num-col">{b.pending || '—'}</td>
                    <td className="num-col" style={{ color: b.lop ? 'var(--red)' : undefined }}>
                      {b.lop || '—'}
                    </td>
                    <td className="num-col">
                      <b style={{ color: b.balance <= 0 ? 'var(--red)' : 'var(--violet)' }}>
                        {b.balance}
                      </b>
                    </td>
                    <td>{b.lastLeaveOn ? fmtShort(b.lastLeaveOn) : '—'}</td>
                  </tr>
                ))
              )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Total · {filteredBalances.length} people</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.opening))}</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.credited))}</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.taken))}</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.pending))}</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.lop))}</td>
                  <td className="num-col">{sum(filteredBalances.map((b) => b.balance))}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <Pagination page={balancesPage} unit="people" />
        </div>
      )}

      {actionConfirmation && (
        <div
          className="modal on"
          onClick={(e) =>
            e.target === e.currentTarget && !decidingId && setActionConfirmation(null)
          }
        >
          <div className="box" style={{ maxWidth: 500 }}>
            <div className="mh">
              <h3>
                {actionConfirmation.decision === 'Approved'
                  ? actionConfirmation.item.createsLossOfPay
                    ? 'Confirm approval (costs pay)?'
                    : actionConfirmation.item.isTwoLevel
                      ? actionConfirmation.item.directApproval || actionConfirmation.item.seniorApproval
                        ? 'Confirm final approval (2 of 2)'
                        : 'Confirm 1st approval (1 of 2)'
                      : 'Confirm leave approval'
                  : 'Confirm leave rejection'}
              </h3>
              <button
                className="x"
                type="button"
                onClick={() => setActionConfirmation(null)}
                disabled={Boolean(decidingId)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {/* Request Summary Card */}
            <div
              style={{
                background: 'var(--panel)',
                border: '1px solid var(--line)',
                borderRadius: 12,
                padding: '14px 16px',
                marginBottom: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <b style={{ fontSize: 15, color: 'var(--ink)' }}>{actionConfirmation.item.employeeName}</b>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {actionConfirmation.item.designation ?? actionConfirmation.item.employeeCode}
                  </div>
                </div>
                <span className={`chip ${actionConfirmation.item.leaveType === 'Unpaid' ? 'c-abs' : 'c-leave'}`}>
                  {actionConfirmation.item.leaveType}
                </span>
              </div>

              <div style={{ fontSize: 13, color: 'var(--ink2)', marginTop: 2 }}>
                <b>Duration:</b> {actionConfirmation.item.days} day{actionConfirmation.item.days === 1 ? '' : 's'} (
                {fmtShort(actionConfirmation.item.fromDate)} to {fmtShort(actionConfirmation.item.toDate)})
                {actionConfirmation.item.isHalfDay && actionConfirmation.item.halfDaySession && (
                  <span> · {HALF_DAY_LABEL[actionConfirmation.item.halfDaySession]}</span>
                )}
              </div>

              {actionConfirmation.item.reason && (
                <div style={{ fontSize: 12.5, color: 'var(--muted)', fontStyle: 'italic' }}>
                  "{actionConfirmation.item.reason}"
                </div>
              )}

              <div style={{ fontSize: 12, color: 'var(--muted2)', borderTop: '1px dashed var(--line)', paddingTop: 6 }}>
                Current balance: <b>{actionConfirmation.item.balanceNow}</b> · Balance after approval:{' '}
                <b>{actionConfirmation.item.balanceAfter}</b>
              </div>
            </div>

            {/* Guidance & Alerts */}
            {actionConfirmation.decision === 'Approved' && actionConfirmation.item.isTwoLevel && (
              actionConfirmation.item.directApproval || actionConfirmation.item.seniorApproval ? (
                <div className="notice blue" style={{ marginBottom: 10 }}>
                  <b>Final Approval (2 of 2):</b> 1st approval was given by{' '}
                  <b>{actionConfirmation.item.directApproval?.name || actionConfirmation.item.seniorApproval?.name}</b>.
                  Your approval will complete the workflow and mark this leave as fully <b>Approved</b>.
                </div>
              ) : (
                <div className="notice blue" style={{ marginBottom: 10 }}>
                  <b>2-Level Approval ({actionConfirmation.item.department || '2-Level'}):</b> This request requires 2 approvals (Direct Manager and{' '}
                  {formatSeniorApproverLabel(actionConfirmation.item.department, actionConfirmation.item.grandManagerName)}).
                  Your approval will record <b>Approval 1 of 2</b>. The leave will remain pending until the 2nd approval is completed.
                </div>
              )
            )}

            {actionConfirmation.decision === 'Approved' ? (
              actionConfirmation.item.createsLossOfPay ? (
                <>
                  <div className="notice bad" style={{ marginBottom: 10 }}>
                    <b>Warning:</b> This request exceeds the available balance. Approving will record{' '}
                    <b>
                      {actionConfirmation.item.unpaidDays} day{actionConfirmation.item.unpaidDays === 1 ? '' : 's'}
                    </b>{' '}
                    as loss of pay, deducted from this month's salary.
                  </div>
                  <p className="hint">
                    The shortfall is settled by this month's salary deduction, not carried forward — next month's credits are theirs in full.
                  </p>
                </>
              ) : (
                <div className="notice blue">
                  Are you sure you want to approve this leave request? The requested {actionConfirmation.item.days} day{actionConfirmation.item.days === 1 ? '' : 's'} will be deducted from their leave balance.
                </div>
              )
            ) : (
              <div className="notice bad">
                Are you sure you want to reject this leave request?
                {actionConfirmation.item.isTwoLevel
                  ? ' Rejection by any approver rejects the request immediately.'
                  : ' The employee will be notified of the rejection.'}
              </div>
            )}

            <div className="mfoot">
              <button
                className="btn ghost"
                type="button"
                onClick={() => setActionConfirmation(null)}
                disabled={Boolean(decidingId)}
              >
                Cancel
              </button>
              <button
                className={`btn ${actionConfirmation.decision === 'Approved' ? 'success' : 'danger'}`}
                type="button"
                onClick={() => void decide(actionConfirmation.item.id, actionConfirmation.decision)}
                disabled={Boolean(decidingId)}
              >
                {decidingId === actionConfirmation.item.id
                  ? 'Submitting…'
                  : actionConfirmation.decision === 'Approved'
                    ? actionConfirmation.item.isTwoLevel
                      ? actionConfirmation.item.directApproval || actionConfirmation.item.seniorApproval
                        ? 'Yes, Fully Approve (2/2)'
                        : 'Yes, Approve (1/2)'
                      : 'Yes, Approve'
                    : 'Yes, Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'log' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <h3 style={{ margin: 0 }}>
              All requests
              {filteredLog.length !== (view?.log ?? []).length && (
                <span
                  className="sub"
                  style={{
                    fontSize: 13,
                    fontWeight: 400,
                    color: 'var(--muted2, #64748b)',
                    marginLeft: 8,
                  }}
                >
                  · {filteredLog.length} of {(view?.log ?? []).length} shown
                </span>
              )}
            </h3>
            {managerFilter !== 'all' && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setManagerFilter('all')}
                style={{ padding: '3px 8px', fontSize: 12 }}
              >
                Clear manager filter
              </button>
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Member</th>
                  <th>Manager</th>
                  <th>Type</th>
                  <th>From</th>
                  <th>To</th>
                  <th className="num-col">Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Decided by</th>
                  {view.isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredLog.length === 0 ? (
                  <tr>
                    <td colSpan={view.isAdmin ? 11 : 10}>
                      <div className="empty">
                        <b>{q || managerFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo ? 'No matching requests' : 'No requests this year.'}</b>
                        {q || managerFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo
                          ? `No requests match the selected filters. Try clearing the search or changing the date/status/manager filter.`
                          : 'Decided requests move to the All requests tab.'}
                      </div>
                    </td>
                  </tr>
                ) : (
                  logPage.items.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="tag">{r.ref}</span>
                      </td>
                      <td>{r.employeeName}</td>
                      <td>
                        <b>{r.directManagerName || (r as any).managerName || '—'}</b>
                      </td>
                      <td>
                        {r.leaveType}
                        {r.holidayName && <div className="hint">{r.holidayName}</div>}
                      </td>
                      <td>{fmtShort(r.fromDate)}</td>
                      <td>{fmtShort(r.toDate)}</td>
                      <td className="num-col">{r.days}</td>
                      <td className="wrap">{r.reason}</td>
                      <td>
                        <span className={`chip ${STATUS_CLASS[r.status]}`}>{r.status}</span>
                      </td>
                      <td>
                        <div>{r.decidedBy ?? '—'}</div>
                        {r.isTwoLevel && (
                          <div className="hint" style={{ fontSize: 11 }}>
                            {r.directApproval && r.seniorApproval
                              ? `2-level: ${r.directApproval.name} & ${r.seniorApproval.name}`
                              : '2-level approval'}
                          </div>
                        )}
                      </td>
                      {view.isAdmin && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                            {r.status === 'Approved' && (
                              <button
                                type="button"
                                className="btn ghost sm"
                                onClick={() => setEditingLeave(r)}
                                style={{ padding: '4px 10px', fontSize: 12, color: 'var(--blue)' }}
                                title="Edit approved leave dates, duration, or type"
                              >
                                ✏️ Edit
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn ghost sm"
                              onClick={() => setDeletingLeave(r)}
                              style={{ padding: '4px 10px', fontSize: 12, color: 'var(--red)' }}
                              title={
                                r.status === 'Approved'
                                  ? 'Delete this leave — days return to the balance and attendance is restored'
                                  : 'Delete this request from the log'
                              }
                            >
                              🗑 Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={logPage} unit="requests" />
        </div>
      )}

      {/* Admin Edit Approved Leave Modal */}
      {editingLeave && (
        <EditApprovedLeaveModal
          leave={editingLeave}
          onClose={() => setEditingLeave(null)}
          onSuccess={(updatedView, successMsg) => {
            setView(updatedView)
            setNotice(successMsg)
            setEditingLeave(null)
          }}
        />
      )}

      {/* Admin Delete Leave Modal — any status; the row is gone for good afterwards. */}
      {deletingLeave && (
        <DeleteLeaveModal
          leave={deletingLeave}
          onClose={() => setDeletingLeave(null)}
          onSuccess={(updatedView, successMsg) => {
            setView(updatedView)
            setError(null)
            setNotice(successMsg)
            setDeletingLeave(null)
          }}
        />
      )}
    </div>
  )
}

const sum = (values: number[]): number =>
  Math.round(values.reduce((total, v) => total + v, 0) * 10) / 10

/** One date box of the All requests range, with its own clear button. */
function DateBox({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string
  label: string
  value: string
  min?: string
  max?: string
  onChange: (next: string) => void
}) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <input
        id={id}
        type="date"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: 'auto',
          height: 34,
          padding: value ? '0 28px 0 12px' : '0 12px',
          borderRadius: 99,
          border: '1px solid var(--line, #e2e8f0)',
          backgroundColor: '#fff',
          fontSize: 13,
          fontFamily: "'Inter', sans-serif",
          outline: 'none',
          color: value ? 'var(--ink, #0f172a)' : 'var(--muted, #94a3b8)',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
          cursor: 'pointer',
        }}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={`Clear ${label.toLowerCase()}`}
          title="Clear"
          style={{
            position: 'absolute',
            right: 8,
            border: 'none',
            background: 'transparent',
            color: 'var(--muted, #94a3b8)',
            cursor: 'pointer',
            fontSize: 11,
            lineHeight: 1,
            padding: '3px 4px',
          }}
        >
          ✕
        </button>
      )}
    </div>
  )
}
