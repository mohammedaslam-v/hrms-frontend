import { useState } from 'react'
import { formatInr } from '../../../shared/lib/format'
import { EyeToggleIcon, MaskedValue } from '../../../shared/ui/MaskedField'
import type { MyTaxResponse } from '../tax.types'
import { exportTaxCsv, printTaxComputation } from '../tax.export'

interface TaxComputationCardProps {
  taxData: MyTaxResponse
}

export function TaxComputationCard({ taxData }: TaxComputationCardProps) {
  const { computation, company } = taxData
  const [showAll, setShowAll] = useState(false)

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
        <h3 style={{ margin: 0 }}>
          Tax computation{' '}
          <span className="sub">
            · new regime, section 115BAC · FY {company.fy} (AY {company.ay})
          </span>
        </h3>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setShowAll((v) => !v)}
          aria-label={showAll ? 'Hide all tax computation amounts' : 'Show all tax computation amounts'}
          title={showAll ? 'Hide all tax computation amounts' : 'Show all tax computation amounts'}
          style={{ padding: '3px 8px', height: 'auto', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <EyeToggleIcon visible={showAll} />
          <span>{showAll ? 'Hide' : 'Show all'}</span>
        </button>
      </div>

      <div id="taxCompute">
        <div className="kv">
          <b>Basic salary</b>
          <span>
            <MaskedValue key={`tc-basic-${showAll}`} value={formatInr(computation.basicAnnual)} label="Basic salary" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>House rent allowance</b>
          <span>
            <MaskedValue key={`tc-hra-${showAll}`} value={formatInr(computation.hraAnnual)} label="House rent allowance" defaultVisible={showAll} />
          </span>
        </div>
        <div className="kv">
          <b>Special allowance</b>
          <span>
            <MaskedValue key={`tc-spec-${showAll}`} value={formatInr(computation.specialAnnual)} label="Special allowance" defaultVisible={showAll} />
          </span>
        </div>

        {computation.variablePay > 0 && (
          <div className="kv">
            <b>Variable pay</b>
            <span>
              <MaskedValue key={`tc-var-${showAll}`} value={formatInr(computation.variablePay)} label="Variable pay" defaultVisible={showAll} />
            </span>
          </div>
        )}

        {computation.bonus > 0 && (
          <div className="kv">
            <b>Bonus</b>
            <span>
              <MaskedValue key={`tc-bon-${showAll}`} value={formatInr(computation.bonus)} label="Bonus" defaultVisible={showAll} />
            </span>
          </div>
        )}

        <div className="kv total">
          <b>Gross salary</b>
          <span>
            <MaskedValue key={`tc-gross-${showAll}`} value={formatInr(computation.grossSalary)} label="Gross salary" bold defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv">
          <b>Less: standard deduction u/s 16(ia)</b>
          <span>
            <MaskedValue key={`tc-std-${showAll}`} value={`− ${formatInr(computation.stdDeduction)}`} label="Standard deduction" defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv">
          <b>Less: employer NPS u/s 80CCD(2)</b>
          <span>
            <MaskedValue key={`tc-nps-${showAll}`} value={`− ${formatInr(computation.npsDeduction)}`} label="Employer NPS" defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv total">
          <b>Taxable income</b>
          <span>
            <MaskedValue key={`tc-taxable-${showAll}`} value={formatInr(computation.taxableIncome)} label="Taxable income" bold defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv">
          <b>Tax on slabs</b>
          <span>
            <MaskedValue key={`tc-slab-${showAll}`} value={formatInr(computation.slabTax)} label="Tax on slabs" defaultVisible={showAll} />
          </span>
        </div>

        {computation.rebate87A > 0 && (
          <div className="kv">
            <b>Less: rebate u/s 87A</b>
            <span>
              <MaskedValue key={`tc-reb-${showAll}`} value={`− ${formatInr(computation.rebate87A)}`} label="Rebate u/s 87A" defaultVisible={showAll} />
            </span>
          </div>
        )}

        {computation.marginalRelief87A > 0 && (
          <div className="kv">
            <b>Less: marginal relief</b>
            <span>
              <MaskedValue key={`tc-mr-${showAll}`} value={`− ${formatInr(computation.marginalRelief87A)}`} label="Marginal relief" defaultVisible={showAll} />
            </span>
          </div>
        )}

        {computation.surchargeAmount > 0 && (
          <div className="kv">
            <b>Add: surcharge at {(computation.surchargeRate * 100).toFixed(0)}%</b>
            <span>
              <MaskedValue key={`tc-sur-${showAll}`} value={`+ ${formatInr(computation.surchargeAmount)}`} label="Surcharge" defaultVisible={showAll} />
            </span>
          </div>
        )}

        {computation.surchargeRelief > 0 && (
          <div className="kv">
            <b>Surcharge marginal relief</b>
            <span>
              <MaskedValue key={`tc-srel-${showAll}`} value={`− ${formatInr(computation.surchargeRelief)}`} label="Surcharge marginal relief" defaultVisible={showAll} />
            </span>
          </div>
        )}

        <div className="kv">
          <b>Add: health &amp; education cess at 4%</b>
          <span>
            <MaskedValue key={`tc-cess-${showAll}`} value={`+ ${formatInr(computation.cessAmount)}`} label="Health and education cess" defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv total">
          <b>Total tax for the year</b>
          <span>
            <MaskedValue key={`tc-tot-${showAll}`} value={formatInr(computation.totalTax)} label="Total tax" bold defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv">
          <b>Monthly TDS</b>
          <span>
            <MaskedValue key={`tc-mtds-${showAll}`} value={formatInr(computation.monthlyTds)} label="Monthly TDS" defaultVisible={showAll} />
          </span>
        </div>

        <div className="kv">
          <b>Effective tax rate</b>
          <span>{computation.effectiveTaxRate.toFixed(2)}% of gross</span>
        </div>
      </div>

      <div style={{ marginTop: '16px', display: 'flex', gap: '9px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn primary sm"
          onClick={() => printTaxComputation(taxData)}
        >
          Download computation
        </button>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => exportTaxCsv(taxData)}
        >
          Download as CSV
        </button>
      </div>
    </div>
  )
}
