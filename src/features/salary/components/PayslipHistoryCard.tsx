import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { CompanySalaryConfig, PayslipHistoryItem } from '../salary.types'

interface PayslipHistoryCardProps {
  history: PayslipHistoryItem[]
  company: CompanySalaryConfig
  onDownloadMonth: (monthKey: string) => void
}

export function PayslipHistoryCard({
  history,
  company,
  onDownloadMonth,
}: PayslipHistoryCardProps) {
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="card mt">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>
          Payslip history{' '}
          <span className="sub">· FY {company.fy}</span>
        </h3>
        {history.length > 0 && (
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => setShowAll((v) => !v)}
            aria-label={showAll ? 'Hide payslip history amounts' : 'Show payslip history amounts'}
            title={showAll ? 'Hide payslip history amounts' : 'Show payslip history amounts'}
            style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <EyeToggleIcon visible={showAll} />
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 13, padding: '12px 0' }}>
          No payslip history records available.
        </div>
      ) : (
        <div>
          {history.map((item) => (
            <div key={item.monthKey} className="doc">
              <span style={{ flex: 1, fontSize: 13.5, color: 'var(--ink)' }}>
                📄 Salary slip · {item.monthLabel}
              </span>
              <span className="tag">
                <MaskedValue
                  key={`${item.monthKey}-${showAll}`}
                  value={formatInr(item.netPay)}
                  label={`Net pay for ${item.monthLabel}`}
                  defaultVisible={showAll}
                />
              </span>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => onDownloadMonth(item.monthKey)}
              >
                Download
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
