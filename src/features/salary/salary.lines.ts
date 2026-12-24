import type { HigherTdsReason, SalarySlip, SlipLine } from './salary.types'

/** Why the higher rate applies, in a few words. */
export const higherTdsWhy = (reason: HigherTdsReason): string =>
  reason === 'missing' ? 'PAN not on record' : 'PAN inoperative (not linked with Aadhaar)'

/** The TDS line's label on the payslip. */
export function tdsLabel(slip: SalarySlip): string {
  if (slip.higherTds) {
    return slip.isContractor
      ? `Income tax (TDS) @ 20% — ${higherTdsWhy(slip.higherTds)}`
      : `Income tax (TDS) — higher rate, ${higherTdsWhy(slip.higherTds)}`
  }
  return slip.isContractor ? 'Income tax (TDS) @ 1% — u/s 194C' : 'Income tax (TDS) — new regime'
}

/** The line under the payslip explaining how tax was taken. */
export function tdsFooter(slip: SalarySlip, fy: string): string {
  if (slip.higherTds) {
    return slip.isContractor
      ? `TDS deducted at 20% instead of 1% because the ${higherTdsWhy(slip.higherTds)}; no PF or professional tax applies.`
      : `TDS deducted at the higher of the normal tax and 20% of pay because the ${higherTdsWhy(slip.higherTds)}.`
  }
  return slip.isContractor
    ? 'TDS deducted at a flat 1% u/s 194C; no PF or professional tax applies.'
    : `Income tax computed under the new regime (section 115BAC) for FY ${fy}.`
}

/** The contractor's base fee: gross without arrears and one-off amounts. */
export const baseRetainer = (slip: SalarySlip): number =>
  slip.earnings.gross -
  slip.earnings.arrears -
  (slip.earnings.incentive ?? 0) -
  (slip.earnings.bonus ?? 0) -
  (slip.earnings.otherEarnings ?? []).reduce((a, b) => a + b.amount, 0)

/** The month's one-off earnings and deductions, as labelled lines. Zero amounts are left out. */
export function extraLines(slip: SalarySlip): { earnings: SlipLine[]; deductions: SlipLine[] } {
  const earnings: SlipLine[] = [
    { label: 'Incentive', amount: slip.earnings.incentive ?? 0 },
    { label: 'Bonus', amount: slip.earnings.bonus ?? 0 },
    ...(slip.earnings.otherEarnings ?? []),
  ].filter((l) => l.amount !== 0)
  const deductions: SlipLine[] = [
    {
      label: slip.isContractor ? `TDS @ ${slip.higherTds ? '20' : '1'}% on one-off pay` : 'Income tax on one-off pay',
      amount: slip.deductions.oneOffTds ?? 0,
    },
    ...(slip.deductions.otherDeductions ?? []),
  ].filter((l) => l.amount !== 0)
  return { earnings, deductions }
}
