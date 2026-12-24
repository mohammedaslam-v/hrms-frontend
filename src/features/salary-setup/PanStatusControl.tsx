import { useEffect, useState } from 'react'
import { LINK_STATUS_URL } from './pan-status'
import { TdsTag } from './PanStatusTab'
import { salarySetupApi } from './salary-setup.api'
import type { PanStatus, PanStatusRow } from './salary-setup.types'

/**
 * PAN status on one person's profile, for admins: the same marking as the
 * PAN status tab in Salary setup, for a new joiner or a one-off correction.
 */
export function PanStatusControl({ employeeId }: { employeeId: number }) {
  const [row, setRow] = useState<PanStatusRow | null>(null)
  const [choice, setChoice] = useState<PanStatus | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let live = true
    salarySetupApi
      .panStatuses(employeeId)
      .then((data) => {
        if (!live) return
        const r = data.rows[0] ?? null
        setRow(r)
        setChoice(r?.panStatus ?? null)
      })
      .catch(() => {
        // Not an admin, or the column is not there yet: show nothing.
        if (live) setRow(null)
      })
    return () => {
      live = false
    }
  }, [employeeId])

  if (!row) return null

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const { results } = await salarySetupApi.savePanStatuses([{ employeeId, status: choice }])
      const result = results[0]
      if (!result?.ok) {
        setMessage({ ok: false, text: result?.error ?? 'Not saved.' })
        return
      }
      const fresh = (await salarySetupApi.panStatuses(employeeId)).rows[0] ?? null
      setRow(fresh)
      setMessage({ ok: true, text: 'Saved. Refresh open months on Payroll register to apply it.' })
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Not saved.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        border: '1px solid var(--line, #e2e8f0)',
        borderRadius: 10,
        padding: '10px 12px',
        marginBottom: 12,
        fontSize: 12.5,
        background: '#f8fafc',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <b>PAN status</b>
        <select
          value={choice ?? ''}
          onChange={(e) => setChoice((e.target.value || null) as PanStatus | null)}
          disabled={saving}
          style={{ width: 140, height: 30, padding: '0 8px', fontSize: 12.5, borderRadius: 6, margin: 0 }}
          aria-label="PAN status"
        >
          <option value="">Not checked</option>
          <option value="operative">Operative</option>
          <option value="inoperative">Inoperative</option>
        </select>
        <button
          type="button"
          className="btn ghost sm"
          disabled={saving || choice === row.panStatus}
          onClick={save}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <TdsTag row={row} />
        <a href={LINK_STATUS_URL} target="_blank" rel="noreferrer" style={{ fontSize: 11.5 }}>
          Check on Income Tax portal ↗
        </a>
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--muted, #64748b)', marginTop: 4 }}>
        {!row.hasValidPan
          ? 'No valid PAN on record — higher TDS applies until a PAN is added.'
          : row.checkedAt
            ? `Last marked ${row.checkedAt.slice(0, 10)}${row.checkedBy ? ` by ${row.checkedBy}` : ''}.`
            : 'Not checked yet — the normal TDS rate applies.'}
        {message && (
          <span style={{ marginLeft: 6, color: message.ok ? '#15803d' : '#be123c' }}>{message.text}</span>
        )}
      </div>
    </div>
  )
}
