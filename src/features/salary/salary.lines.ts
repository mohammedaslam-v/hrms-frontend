import type { SalarySlip, SlipLine } from './salary.types'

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
    { label: slip.isContractor ? 'TDS @ 1% on one-off pay' : 'Income tax on one-off pay', amount: slip.deductions.oneOffTds ?? 0 },
    ...(slip.deductions.otherDeductions ?? []),
  ].filter((l) => l.amount !== 0)
  return { earnings, deductions }
}
