import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { CompanySalaryConfig, SalarySlip } from '../salary.types'
import { extraLines } from '../salary.lines'

const isEmptyField = (val?: string | null): boolean =>
  !val || val.trim() === '' || val.trim() === '—' || val.trim() === '-' || val.trim().toLowerCase() === 'not on file'

interface SalarySlipCardProps {
  slip: SalarySlip | null
  company: CompanySalaryConfig
  selectedMonth: string
  loading?: boolean
  onMonthChange: (month: string) => void
  onDownload: () => void
  /** Admin viewing someone else's pay: opens Edit pay for this month. */
  onEditPay?: () => void
}

export function SalarySlipCard({
  slip,
  company,
  selectedMonth,
  loading = false,
  onMonthChange,
  onDownload,
  onEditPay,
}: SalarySlipCardProps) {
  const [showAllSalary, setShowAllSalary] = useState(false)
  const [showNetPay, setShowNetPay] = useState(false)
  const extras = slip ? extraLines(slip) : { earnings: [], deductions: [] }
  // Shown on both sides of an employee's slip, as HR's payslip does; contractors have none.
  const employerPf = slip && !slip.isContractor ? slip.employer?.employerPf ?? 0 : 0

  const toggleAllSalary = () => {
    const next = !showAllSalary
    setShowAllSalary(next)
    setShowNetPay(next)
  }

  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number)
    const prevDate = new Date(y, m - 2, 1)
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`
    onMonthChange(prevKey)
  }

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number)
    const nextDate = new Date(y, m, 1)
    const nextKey = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`
    onMonthChange(nextKey)
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h3 style={{ margin: 0 }}>Salary slip</h3>
          {slip && (
            <button
              type="button"
              className="btn sm ghost"
              onClick={toggleAllSalary}
              aria-label={showAllSalary ? 'Hide all salary figures' : 'Show all salary figures'}
              title={showAllSalary ? 'Hide all salary figures' : 'Show all salary figures'}
              style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <EyeToggleIcon visible={showAllSalary} />
              <span>{showAllSalary ? 'Hide' : 'Show all'}</span>
            </button>
          )}
        </div>
        {loading && (
          <span style={{ fontSize: 12, color: 'var(--blue, #2563eb)', fontWeight: 600 }}>
            Updating data…
          </span>
        )}
      </div>

      <div
        className="filters"
        style={{
          marginBottom: 16,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="f" style={{ margin: 0 }}>
          <label htmlFor="msMonth">Month</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="btn sm ghost"
              onClick={handlePrevMonth}
              title="Previous Month"
              style={{ padding: '4px 9px', height: 36, minWidth: 32, fontSize: 16, fontWeight: 700 }}
            >
              ‹
            </button>
            <input
              id="msMonth"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) onMonthChange(e.target.value)
              }}
              style={{ height: 36 }}
            />
            <button
              type="button"
              className="btn sm ghost"
              onClick={handleNextMonth}
              title="Next Month"
              style={{ padding: '4px 9px', height: 36, minWidth: 32, fontSize: 16, fontWeight: 700 }}
            >
              ›
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
        {onEditPay && (
          <button
            type="button"
            className="btn ghost"
            onClick={onEditPay}
            disabled={loading}
            style={{ height: 36 }}
            title="Add incentive, bonus or deductions, or change LOP days for this month"
          >
            ✎ Edit pay
          </button>
        )}
        <button
          type="button"
          className="btn primary"
          onClick={onDownload}
          disabled={!slip || loading}
          style={{ height: 36 }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ marginRight: 4 }}
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Download Payslip
        </button>
        </div>
      </div>

      {!slip ? (
        <div className="empty" style={{ padding: '36px 20px', textAlign: 'center' }}>
          <b style={{ display: 'block', marginBottom: 6 }}>No slip for this month</b>
          <span style={{ color: 'var(--muted)' }}>
            The employee was not on active payroll during {selectedMonth}.
          </span>
        </div>
      ) : (
        <div className="slip">
          {/* Header */}
          <div className="sh">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div className="disp" style={{ fontSize: 16, color: 'var(--ink)' }}>
                  {company.name}
                </div>
                <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                  {company.address} · PAN {company.pan} · TAN {company.tan}
                </small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div
                  className="disp"
                  style={{ fontSize: 15, color: 'var(--blue, #2563eb)' }}
                >
                  Salary slip
                </div>
                <small style={{ fontWeight: 600, color: 'var(--ink2)' }}>
                  {slip.monthLabel}
                  <span
                    title={
                      slip.status === 'Paid'
                        ? 'Paid to the bank. These figures are final.'
                        : 'Not paid yet. These figures may still change.'
                    }
                    style={{
                      marginLeft: 6,
                      padding: '1px 6px',
                      background: slip.status === 'Paid' ? 'var(--green-soft, #e8f6ef)' : '#fef3c7',
                      color: slip.status === 'Paid' ? 'var(--green, #0f9d63)' : '#b45309',
                      borderRadius: 4,
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  >
                    {slip.status === 'Paid' ? 'Paid' : 'Provisional'}
                  </span>
                </small>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="sb">
            {/* Employee Meta Grid */}
            <div className="slipgrid" style={{ marginBottom: 18 }}>
              <div>
                <div className="kv">
                  <b>Employee name</b>
                  <span>{slip.employee.name}</span>
                </div>
                <div className="kv">
                  <b>Employee code</b>
                  <span>{slip.employee.code}</span>
                </div>
                <div className="kv">
                  <b>Designation</b>
                  <span>{slip.employee.title}</span>
                </div>
                <div className="kv">
                  <b>Department</b>
                  <span>{slip.employee.department}</span>
                </div>
                <div className="kv">
                  <b>Date of joining</b>
                  <span>{slip.employee.dateOfJoining}</span>
                </div>
              </div>
              <div>
                <div className="kv">
                  <b>PAN</b>
                  <span>
                    {isEmptyField(slip.employee.pan) ? (
                      slip.employee.pan || '—'
                    ) : (
                      <MaskedValue value={slip.employee.pan} label="PAN" monospace />
                    )}
                  </span>
                </div>
                <div className="kv">
                  <b>UAN</b>
                  <span>
                    {isEmptyField(slip.employee.uan) ? (
                      slip.employee.uan || '—'
                    ) : (
                      <MaskedValue value={slip.employee.uan} label="UAN" monospace />
                    )}
                  </span>
                </div>
                <div className="kv">
                  <b>Bank account</b>
                  <span>
                    {isEmptyField(slip.employee.bankAccount) ? (
                      slip.employee.bankAccount || '—'
                    ) : (
                      <MaskedValue value={slip.employee.bankAccount} label="Bank account" monospace />
                    )}
                  </span>
                </div>
                <div className="kv">
                  <b>IFSC code</b>
                  <span>{slip.employee.ifsc || '—'}</span>
                </div>
                <div className="kv">
                  <b>Days paid</b>
                  <span>
                    {slip.payableDays} of {slip.monthDays}
                    {slip.lopDays > 0 ? ` · ${slip.lopDays} LOP` : ''}
                  </span>
                </div>
                <div className="kv">
                  <b>Work location</b>
                  <span>{slip.employee.workState}</span>
                </div>
              </div>
            </div>

            {/* Only on the payslip for the month an appraisal starts. */}
            {slip.appraisal && (
              <div
                style={{
                  margin: '14px 0 4px',
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  color: '#14532d',
                  fontSize: 13,
                }}
              >
                <b>Appraisal</b> — revised annual CTC from {appraisalDate(slip.appraisal.effectiveFrom)}:{' '}
                {slip.appraisal.previousCtc != null && (
                  <>
                    <MaskedValue
                      key={`appr-old-${showAllSalary}`}
                      value={formatInr(slip.appraisal.previousCtc)}
                      label="Previous CTC"
                      defaultVisible={showAllSalary}
                    />{' '}
                    →{' '}
                  </>
                )}
                <b>
                  <MaskedValue
                    key={`appr-new-${showAllSalary}`}
                    value={formatInr(slip.appraisal.newCtc)}
                    label="Revised CTC"
                    defaultVisible={showAllSalary}
                  />
                </b>
                {slip.appraisal.increasePct != null && (
                  <> ({slip.appraisal.increasePct > 0 ? '+' : ''}{slip.appraisal.increasePct}%)</>
                )}
                {slip.appraisal.note && <div style={{ marginTop: 3, opacity: 0.85 }}>{slip.appraisal.note}</div>}
              </div>
            )}

            {/* Earnings & Deductions Tables */}
            <div className="slipgrid">
              <div>
                {/* One template for everyone: a contractor's fee sits on the first
                    line and the salary heads they do not have are left out. */}
                <h4>Earnings</h4>
                {slip.isContractor ? (
                  <div className="kv">
                    <b>Retainer fee</b>
                    <span>
                      <MaskedValue
                        key={`retainer-${showAllSalary}`}
                        value={formatInr(slip.earnings.basic)}
                        label="Retainer fee"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="kv">
                      <b>Basic salary</b>
                      <span>
                        <MaskedValue
                          key={`basic-${showAllSalary}`}
                          value={formatInr(slip.earnings.basic)}
                          label="Basic salary"
                          defaultVisible={showAllSalary}
                        />
                      </span>
                    </div>
                    <div className="kv">
                      <b>House rent allowance</b>
                      <span>
                        <MaskedValue
                          key={`hra-${showAllSalary}`}
                          value={formatInr(slip.earnings.hra)}
                          label="House rent allowance"
                          defaultVisible={showAllSalary}
                        />
                      </span>
                    </div>
                    <div className="kv">
                      <b>Other allowance</b>
                      <span>
                        <MaskedValue
                          key={`special-${showAllSalary}`}
                          value={formatInr(slip.earnings.special)}
                          label="Other allowance"
                          defaultVisible={showAllSalary}
                        />
                      </span>
                    </div>
                  </>
                )}
                {slip.earnings.arrears !== 0 && (
                  <div className="kv">
                    <b>{slip.earnings.arrears > 0 ? 'Arrears (earlier months)' : 'Recovery (earlier months)'}</b>
                    <span>
                      <MaskedValue
                        key={`arrears-${showAllSalary}`}
                        value={`${slip.earnings.arrears < 0 ? '−' : ''}${formatInr(Math.abs(slip.earnings.arrears))}`}
                        label="Arrears"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                )}
                {extras.earnings.map((l, i) => (
                  <div className="kv" key={`e-${i}-${l.label}`}>
                    <b>{l.label}</b>
                    <span>
                      <MaskedValue
                        key={`xe-${i}-${showAllSalary}`}
                        value={formatInr(l.amount)}
                        label={l.label}
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                ))}
                {/* As on HR's payslip: employer PF is part of the CTC, so it is shown
                    as an earning and taken back as a deduction — net is unchanged. */}
                {employerPf > 0 && (
                  <div className="kv">
                    <b>Employer PF contribution</b>
                    <span>
                      <MaskedValue
                        key={`erpf-e-${showAllSalary}`}
                        value={formatInr(employerPf)}
                        label="Employer PF contribution"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                )}
                <div className="kv total">
                  <b>Total earnings</b>
                  <span>
                    <MaskedValue
                      key={`gross-${showAllSalary}`}
                      value={formatInr(slip.earnings.gross + employerPf)}
                      label="Total earnings"
                      defaultVisible={showAllSalary}
                    />
                  </span>
                </div>
              </div>

              <div>
                <h4>Deductions</h4>
                {/* A contractor has no PF or PT: only the TDS line, plus any EMI or one-off lines. */}
                {!slip.isContractor && (
                  <>
                    <div className="kv">
                      <b>Provident fund — employee</b>
                      <span>
                        <MaskedValue
                          key={`epf-${showAllSalary}`}
                          value={formatInr(slip.deductions.employeePf)}
                          label="Employee PF"
                          defaultVisible={showAllSalary}
                        />
                      </span>
                    </div>
                    <div className="kv">
                      <b>Professional tax</b>
                      <span>
                        <MaskedValue
                          key={`pt-${showAllSalary}`}
                          value={formatInr(slip.deductions.professionalTax)}
                          label="Professional tax"
                          defaultVisible={showAllSalary}
                        />
                      </span>
                    </div>
                    {employerPf > 0 && (
                      <div className="kv">
                        <b>Employer PF deduction</b>
                        <span>
                          <MaskedValue
                            key={`erpf-d-${showAllSalary}`}
                            value={formatInr(employerPf)}
                            label="Employer PF deduction"
                            defaultVisible={showAllSalary}
                          />
                        </span>
                      </div>
                    )}
                  </>
                )}
                <div className="kv">
                  <b>{slip.isContractor ? 'Income tax (TDS) @ 1% — u/s 194C' : 'Income tax (TDS) — new regime'}</b>
                  <span>
                    <MaskedValue
                      key={`tds-${showAllSalary}`}
                      value={formatInr(slip.deductions.tds)}
                      label="Income tax (TDS)"
                      defaultVisible={showAllSalary}
                    />
                  </span>
                </div>
                {slip.deductions.loanEmi > 0 && (
                  <div className="kv">
                    <b>Loan / Advance EMI</b>
                    <span>
                      <MaskedValue
                        key={`emi-${showAllSalary}`}
                        value={formatInr(slip.deductions.loanEmi)}
                        label="Loan / Advance EMI"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                )}
                {extras.deductions.map((l, i) => (
                  <div className="kv" key={`d-${i}-${l.label}`}>
                    <b>{l.label}</b>
                    <span>
                      <MaskedValue
                        key={`xd-${i}-${showAllSalary}`}
                        value={formatInr(l.amount)}
                        label={l.label}
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                ))}
                <div className="kv total">
                  <b>Total deductions</b>
                  <span>
                    <MaskedValue
                      key={`totded-${showAllSalary}`}
                      value={formatInr(slip.deductions.total + employerPf)}
                      label="Total deductions"
                      defaultVisible={showAllSalary}
                    />
                  </span>
                </div>
              </div>
            </div>

            {/* Net Pay Banner */}
            <div className="netpay">
              <div>
                <div className="netpay-label">Net pay</div>
                <div className="n">
                  <MaskedValue
                    value={formatInr(slip.netPay)}
                    label="Net pay"
                    visible={showNetPay}
                    onToggle={setShowNetPay}
                  />
                </div>
              </div>
              <div className="w" style={{ letterSpacing: showNetPay ? undefined : '0.08em' }}>
                {showNetPay ? slip.netPayWords : '••••••••••••••••••••••••'}
              </div>
            </div>

            {/* Employer Contributions & YTD */}
            <div className="slipgrid" style={{ marginTop: 18 }}>
              {!slip.isContractor && (
                <div>
                  <h4>Employer contributions</h4>
                  <div className="kv">
                    <b>Provident fund (EPF 3.67%)</b>
                    <span>
                      <MaskedValue
                        key={`erepf-${showAllSalary}`}
                        value={formatInr(slip.employer.employerEpf)}
                        label="Employer EPF"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                  <div className="kv">
                    <b>Pension scheme (EPS 8.33%)</b>
                    <span>
                      <MaskedValue
                        key={`ereps-${showAllSalary}`}
                        value={formatInr(slip.employer.eps)}
                        label="Employer EPS"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                  <div className="kv">
                    <b>PF wages considered</b>
                    <span>
                      <MaskedValue
                        key={`pfwage-${showAllSalary}`}
                        value={formatInr(slip.employer.pfWage)}
                        label="PF wages considered"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                </div>
              )}
                <div>
                  <h4>Year to date</h4>
                  <div className="kv">
                    <b>Annual CTC</b>
                    <span>
                      <MaskedValue
                        key={`ytdctc-${showAllSalary}`}
                        value={formatInr(slip.ytd.annualCtc)}
                        label="Annual CTC"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                  <div className="kv">
                    <b>Annual tax liability</b>
                    <span>
                      <MaskedValue
                        key={`ytdtax-${showAllSalary}`}
                        value={formatInr(slip.ytd.annualTax)}
                        label="Annual tax liability"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                  <div className="kv">
                    <b>TDS deducted till date</b>
                    <span>
                      <MaskedValue
                        key={`ytdtds-${showAllSalary}`}
                        value={formatInr(slip.ytd.tdsDeductedTillDate)}
                        label="TDS deducted till date"
                        defaultVisible={showAllSalary}
                      />
                    </span>
                  </div>
                </div>
            </div>

            <p
              className="hint"
              style={{
                marginTop: 18,
                fontSize: 12,
                color: 'var(--muted2)',
                borderTop: '1px solid var(--line2)',
                paddingTop: 12,
              }}
            >
              Computer generated statement — no signature required.{' '}
              {slip.isContractor
                ? 'TDS deducted at a flat 1% u/s 194C; no PF or professional tax applies.'
                : `Income tax computed under the new regime (section 115BAC) for FY ${company.fy}.`}
              {slip.status === 'Paid' ? ' · Paid; figures are final.' : ' · Provisional; may change until paid.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

const appraisalDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
