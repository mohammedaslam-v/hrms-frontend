import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { TdsScheduleView } from '../tax.types'

interface TdsScheduleCardProps {
  schedule: TdsScheduleView
  totalTax: number
}

export function TdsScheduleCard({ schedule, totalTax }: TdsScheduleCardProps) {
  const [showAll, setShowAll] = useState(false)
  const percent =
    totalTax > 0
      ? Math.min(100, (schedule.deductedTillDate / totalTax) * 100)
      : 0

  return (
    <div className="card mt">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>TDS schedule</h3>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setShowAll((v) => !v)}
          aria-label={showAll ? 'Hide TDS amounts' : 'Show TDS amounts'}
          title={showAll ? 'Hide TDS amounts' : 'Show TDS amounts'}
          style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <EyeToggleIcon visible={showAll} />
        </button>
      </div>
      <div id="tdsSchedule">
        <div className="kv">
          <b>Months elapsed</b>
          <span>
            {schedule.monthsElapsed} of {schedule.totalMonths}
          </span>
        </div>
        <div className="kv">
          <b>Deducted till last month</b>
          <span>
            <MaskedValue key={`tds-ded-${showAll}`} value={formatInr(schedule.deductedTillDate)} label="Deducted till last month" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Remaining this FY</b>
          <span>
            <MaskedValue key={`tds-rem-${showAll}`} value={formatInr(Math.max(0, schedule.remainingThisFy))} label="Remaining this FY" defaultVisible={showAll} />
          </span>
        </div>

        <div className="bar mt">
          <i
            style={{
              width: `${percent}%`,
              background: 'var(--violet, #6d53f0)',
            }}
          />
        </div>

        <div className="hint mt8">{schedule.explanationNote}</div>
      </div>
    </div>
  )
}
