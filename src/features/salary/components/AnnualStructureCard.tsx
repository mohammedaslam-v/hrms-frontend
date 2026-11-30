import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { AnnualStructureView } from '../salary.types'

interface AnnualStructureCardProps {
  structure: AnnualStructureView
}

export function AnnualStructureCard({ structure }: AnnualStructureCardProps) {
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Annual structure</h3>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setShowAll((v) => !v)}
          aria-label={showAll ? 'Hide annual structure amounts' : 'Show annual structure amounts'}
          title={showAll ? 'Hide annual structure amounts' : 'Show annual structure amounts'}
          style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <EyeToggleIcon visible={showAll} />
          <span>{showAll ? 'Hide' : 'Show all'}</span>
        </button>
      </div>
      <div>
        <div className="kv">
          <b>Basic (40% of CTC)</b>
          <span>
            <MaskedValue key={`as-basic-${showAll}`} value={formatInr(structure.basicAnnual)} label="Basic" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>House rent allowance</b>
          <span>
            <MaskedValue key={`as-hra-${showAll}`} value={formatInr(structure.hraAnnual)} label="House rent allowance" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Other allowances</b>
          <span>
            <MaskedValue key={`as-other-${showAll}`} value={formatInr(structure.specialAnnual)} label="Other allowances" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Employee PF (12%)</b>
          <span>
            <MaskedValue key={`as-eepf-${showAll}`} value={formatInr(structure.eePfAnnual)} label="Employee PF" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Employer PF</b>
          <span>
            <MaskedValue key={`as-erpf-${showAll}`} value={formatInr(structure.erPfAnnual)} label="Employer PF" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Gratuity provision</b>
          <span>
            <MaskedValue key={`as-grat-${showAll}`} value={formatInr(structure.gratuityAnnual)} label="Gratuity provision" defaultVisible={showAll} />
          </span>
        </div>

        {structure.variablePay > 0 && (
          <div className="kv">
            <b>Variable pay (annual)</b>
            <span>
              <MaskedValue key={`as-var-${showAll}`} value={formatInr(structure.variablePay)} label="Variable pay" defaultVisible={showAll} />
            </span>
          </div>
        )}

        {structure.bonus > 0 && (
          <div className="kv">
            <b>Bonus</b>
            <span>
              <MaskedValue key={`as-bonus-${showAll}`} value={formatInr(structure.bonus)} label="Bonus" defaultVisible={showAll} />
            </span>
          </div>
        )}

        <div className="kv total">
          <b>Annual CTC</b>
          <span>
            <MaskedValue key={`as-ctc-${showAll}`} value={formatInr(structure.ctc)} label="Annual CTC" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Monthly gross</b>
          <span>
            <MaskedValue key={`as-gross-${showAll}`} value={formatInr(structure.grossMonthly)} label="Monthly gross" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Annual tax (new regime)</b>
          <span>
            <MaskedValue key={`as-tax-${showAll}`} value={formatInr(structure.annualTax)} label="Annual tax" defaultVisible={showAll} />
          </span>
        </div>
      </div>
    </div>
  )
}
