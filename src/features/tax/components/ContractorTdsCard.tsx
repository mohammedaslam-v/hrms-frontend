import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { MyTaxResponse } from '../tax.types'
import { contractorRatePct } from '../tax.export'

/**
 * A contractor's year in place of the salary computation: no salary heads,
 * slabs, standard deduction or rebate — a flat TDS on everything paid.
 */
export function ContractorTdsCard({ taxData }: { taxData: MyTaxResponse }) {
  const { computation, company } = taxData
  const [showAll, setShowAll] = useState(false)
  const pct = contractorRatePct(computation.contractorTdsRate)

  const money = (key: string, label: string, value: number, bold = false) => (
    <MaskedValue key={`ct-${key}-${showAll}`} value={formatInr(value)} label={label} bold={bold} defaultVisible={showAll} />
  )

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
        <h3 style={{ margin: 0 }}>
          Contractor TDS <span className="sub">· flat {pct}% u/s 194C · FY {company.fy}</span>
        </h3>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setShowAll((v) => !v)}
          aria-label={showAll ? 'Hide all amounts' : 'Show all amounts'}
          style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <EyeToggleIcon visible={showAll} />
          <span>{showAll ? 'Hide' : 'Show all'}</span>
        </button>
      </div>

      <div className="kv">
        <b>Annual retainer fee</b>
        <span>{money('fee', 'Annual retainer fee', computation.basicAnnual)}</span>
      </div>
      {computation.variablePay > 0 && (
        <div className="kv">
          <b>Variable pay</b>
          <span>{money('var', 'Variable pay', computation.variablePay)}</span>
        </div>
      )}
      {computation.bonus > 0 && (
        <div className="kv">
          <b>Bonus</b>
          <span>{money('bon', 'Bonus', computation.bonus)}</span>
        </div>
      )}
      <div className="kv total">
        <b>Total paid in the year</b>
        <span>{money('gross', 'Total paid', computation.grossSalary, true)}</span>
      </div>
      <div className="kv">
        <b>TDS rate</b>
        <span>{pct}% (u/s 194C)</span>
      </div>
      <div className="kv total">
        <b>Total TDS for the year</b>
        <span>{money('tot', 'Total TDS for the year', computation.totalTax, true)}</span>
      </div>
      <div className="kv">
        <b>TDS each month (on the retainer)</b>
        <span>{money('mo', 'Monthly TDS', computation.monthlyTds)}</span>
      </div>
      <div className="kv">
        <b>PF, professional tax, gratuity</b>
        <span>Not deducted</span>
      </div>

      <div className="hint" style={{ marginTop: 10, fontSize: 11.5 }}>
        {pct}% is also deducted from any arrears, incentive or bonus in the month it is paid. Slabs, the standard
        deduction and the 87A rebate apply to salaried employees only.
      </div>
    </div>
  )
}
