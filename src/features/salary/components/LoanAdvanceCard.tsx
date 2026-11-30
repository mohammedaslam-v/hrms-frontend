import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { EmployeeLoanView } from '../salary.types'

interface LoanAdvanceCardProps {
  loan: EmployeeLoanView | null
}

export function LoanAdvanceCard({ loan }: LoanAdvanceCardProps) {
  const [showAll, setShowAll] = useState(false)

  if (!loan) return null

  const pct =
    loan.principal > 0
      ? Math.min(100, Math.round((loan.repaidAmount / loan.principal) * 100))
      : 0

  return (
    <div className="card mt">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Loan &amp; advance</h3>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setShowAll((v) => !v)}
          aria-label={showAll ? 'Hide loan amounts' : 'Show loan amounts'}
          title={showAll ? 'Hide loan amounts' : 'Show loan amounts'}
          style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <EyeToggleIcon visible={showAll} />
        </button>
      </div>
      <div>
        <div className="kv">
          <b>Purpose</b>
          <span>{loan.purpose}</span>
        </div>
        <div className="kv">
          <b>Principal</b>
          <span>
            <MaskedValue key={`loan-prin-${showAll}`} value={formatInr(loan.principal)} label="Principal" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Monthly EMI</b>
          <span>
            <MaskedValue key={`loan-emi-${showAll}`} value={formatInr(loan.emi)} label="Monthly EMI" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Interest rate</b>
          <span>{loan.interestRate > 0 ? `${loan.interestRate}%` : 'Interest free'}</span>
        </div>
        <div className="kv">
          <b>Instalments paid</b>
          <span>
            {loan.paidMonths} of {loan.tenureMonths}
          </span>
        </div>
        <div className="kv">
          <b>Repaid so far</b>
          <span>
            <MaskedValue key={`loan-rep-${showAll}`} value={formatInr(loan.repaidAmount)} label="Repaid so far" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Outstanding</b>
          <span>
            <MaskedValue key={`loan-out-${showAll}`} value={formatInr(loan.outstandingAmount)} label="Outstanding" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Final instalment</b>
          <span>{loan.finalMonth}</span>
        </div>
        <div className="bar mt">
          <i
            style={{
              width: `${pct}%`,
              background: 'var(--coral, #ea6a18)',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            color: 'var(--muted)',
            marginTop: 5,
          }}
        >
          <span>{pct}% repaid</span>
          <span>{loan.tenureMonths - loan.paidMonths} months remaining</span>
        </div>
      </div>
    </div>
  )
}
