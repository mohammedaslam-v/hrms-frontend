import React, { useEffect, useMemo, useState } from 'react'
import { salarySetupApi } from './salary-setup.api'
import { LINK_STATUS_URL, maskPan } from './pan-status'
import type { PanStatus, PanStatusRow, PanStatusView } from './salary-setup.types'

type Filter = 'all' | 'unchecked' | 'operative' | 'inoperative' | 'missing' | 'higher'
type Choice = PanStatus | null

/**
 * PAN status: HR checks each PAN on the Income Tax portal and marks it
 * Operative or Inoperative. Payroll then applies the higher TDS rate — 20%
 * for contractors, the higher of normal tax and 20% for employees — to anyone
 * marked Inoperative or with no valid PAN on record.
 */
export function PanStatusTab() {
  const [view, setView] = useState<PanStatusView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showPans, setShowPans] = useState(false)

  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('ALL')

  /** Unsaved choices, by employee. */
  const [changes, setChanges] = useState<Record<number, Choice>>({})
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<Record<number, string>>({})

  const reload = () =>
    salarySetupApi.panStatuses().then((data) => {
      setView(data)
      return data
    })

  useEffect(() => {
    let live = true
    salarySetupApi
      .panStatuses()
      .then((data) => {
        if (live) setView(data)
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : 'Could not load PAN status.')
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [])

  const rows = useMemo(() => view?.rows ?? [], [view])
  const choiceOf = (r: PanStatusRow): Choice => (r.employeeId in changes ? changes[r.employeeId] : r.panStatus)
  const isMe = (r: PanStatusRow) => view != null && r.employeeId === view.viewerId

  const counts = useMemo(() => {
    const c = { all: rows.length, unchecked: 0, operative: 0, inoperative: 0, missing: 0, higher: 0 }
    for (const r of rows) {
      if (!r.hasValidPan) c.missing++
      if (r.higherTds) c.higher++
      if (r.panStatus === 'operative') c.operative++
      else if (r.panStatus === 'inoperative') c.inoperative++
      else if (r.hasValidPan) c.unchecked++
    }
    return c
  }, [rows])

  const departments = useMemo(
    () => [...new Set(rows.map((r) => r.department).filter((d): d is string => Boolean(d)))].sort(),
    [rows],
  )

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (department !== 'ALL' && r.department !== department) return false
      if (q && !`${r.fullName} ${r.employeeCode} ${r.pan ?? ''}`.toLowerCase().includes(q)) return false
      switch (filter) {
        case 'unchecked':
          return r.hasValidPan && r.panStatus === null
        case 'operative':
          return r.panStatus === 'operative'
        case 'inoperative':
          return r.panStatus === 'inoperative'
        case 'missing':
          return !r.hasValidPan
        case 'higher':
          return r.higherTds != null
        default:
          return true
      }
    })
  }, [rows, filter, search, department])

  const pending = rows.filter((r) => r.employeeId in changes && changes[r.employeeId] !== r.panStatus)

  const choose = (id: number, value: Choice) => {
    setChanges((c) => ({ ...c, [id]: value }))
    setFailed((f) => {
      const next = { ...f }
      delete next[id]
      return next
    })
  }

  const markSelected = (value: Choice) => {
    const ids = visible.filter((r) => selected.has(r.employeeId) && !isMe(r)).map((r) => r.employeeId)
    setChanges((c) => {
      const next = { ...c }
      for (const id of ids) next[id] = value
      return next
    })
    setNotice(`${ids.length} selected marked ${label(value)}. Click “Save changes” to keep it.`)
  }

  const save = async () => {
    if (pending.length === 0) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const { results } = await salarySetupApi.savePanStatuses(
        pending.map((r) => ({ employeeId: r.employeeId, status: changes[r.employeeId] })),
      )
      const bad: Record<number, string> = {}
      for (const r of results) if (!r.ok) bad[r.employeeId] = r.error ?? 'Not saved'
      setFailed(bad)
      setChanges((c) => {
        const next: Record<number, Choice> = {}
        for (const id of Object.keys(bad).map(Number)) if (id in c) next[id] = c[id]
        return next
      })
      setSelected(new Set())
      await reload()
      const ok = results.filter((r) => r.ok).length
      setNotice(
        `${ok} of ${results.length} saved.${Object.keys(bad).length ? ' The rows in red were not saved — see why beside them.' : ''} Press Refresh on Payroll register for open months to apply the new TDS.`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }

  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.employeeId) || isMe(r))
  const toggleAll = () =>
    setSelected(allVisibleSelected ? new Set() : new Set(visible.filter((r) => !isMe(r)).map((r) => r.employeeId)))
  const toggle = (id: number) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  if (loading) return <div style={emptyBox}>Loading PAN status…</div>
  if (!view) return <div style={emptyBox}>{error ?? 'Could not load PAN status.'}</div>

  return (
    <div>
      {error && <Note tone="bad" onDismiss={() => setError(null)}>{error}</Note>}
      {notice && <Note tone="good" onDismiss={() => setNotice(null)}>{notice}</Note>}

      <div style={hint}>
        Check each PAN on the{' '}
        <a href={LINK_STATUS_URL} target="_blank" rel="noreferrer">
          Income Tax portal (Link Aadhaar Status)
        </a>{' '}
        or the CA’s TRACES login, then mark it <b>Operative</b> or <b>Inoperative</b>. Anyone marked Inoperative, or
        with no valid PAN on record, pays the <b>higher TDS</b>: contractors 20% instead of 1%, employees the higher of
        their normal tax and 20%. “Not checked” keeps the normal rate. A changed PAN goes back to Not checked.
      </div>

      {/* Counts double as filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {(
          [
            ['all', `All ${counts.all}`],
            ['unchecked', `Not checked ${counts.unchecked}`],
            ['operative', `Operative ${counts.operative}`],
            ['inoperative', `Inoperative ${counts.inoperative}`],
            ['missing', `No valid PAN ${counts.missing}`],
            ['higher', `Higher TDS ${counts.higher}`],
          ] as const
        ).map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            style={{ ...chip, ...(filter === key ? chipOn : null) }}
          >
            {text}
          </button>
        ))}
      </div>

      <div style={toolbar}>
        <input
          placeholder="Search name, code or PAN…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...control, width: 220 }}
        />
        <select value={department} onChange={(e) => setDepartment(e.target.value)} style={{ ...control, width: 170 }}>
          <option value="ALL">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <button type="button" style={smallBtn} onClick={() => setShowPans((s) => !s)}>
          {showPans ? 'Hide PANs' : 'Show PANs'}
        </button>
        <div style={{ flex: 1 }} />
        <span style={subLine}>Mark selected ({[...selected].length}):</span>
        <button type="button" style={smallBtn} disabled={selected.size === 0} onClick={() => markSelected('operative')}>
          Operative
        </button>
        <button type="button" style={smallBtn} disabled={selected.size === 0} onClick={() => markSelected('inoperative')}>
          Inoperative
        </button>
        <button type="button" style={smallBtn} disabled={selected.size === 0} onClick={() => markSelected(null)}>
          Not checked
        </button>
        <button
          type="button"
          onClick={save}
          disabled={pending.length === 0 || saving}
          style={{
            ...primaryBtn,
            background: pending.length === 0 || saving ? '#94a3b8' : '#0284c7',
            cursor: pending.length === 0 || saving ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? 'Saving…' : `Save changes${pending.length ? ` (${pending.length})` : ''}`}
        </button>
      </div>

      <div style={tableWrap}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              <th style={{ ...th, width: 36 }}>
                <input type="checkbox" aria-label="Select all shown" checked={allVisibleSelected} onChange={toggleAll} style={checkbox} />
              </th>
              <th style={th}>Employee</th>
              <th style={th}>Department</th>
              <th style={th}>PAN</th>
              <th style={th}>Status</th>
              <th style={th}>Last marked</th>
              <th style={th}>TDS</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} style={{ ...td, textAlign: 'center', padding: 30, color: 'var(--muted, #64748b)' }}>
                  Nobody matches.
                </td>
              </tr>
            )}
            {visible.map((r) => {
              const choice = choiceOf(r)
              const changed = r.employeeId in changes && changes[r.employeeId] !== r.panStatus
              const me = isMe(r)
              const bg = failed[r.employeeId] ? '#fff1f2' : changed ? '#fffbeb' : selected.has(r.employeeId) ? '#f0f9ff' : undefined
              return (
                <tr key={r.employeeId} style={{ background: bg }}>
                  <td style={td}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.fullName}`}
                      checked={selected.has(r.employeeId)}
                      disabled={me}
                      onChange={() => toggle(r.employeeId)}
                      style={checkbox}
                    />
                  </td>
                  <td style={td}>
                    <div style={{ fontWeight: 600 }}>{r.fullName}</div>
                    <div style={subLine}>
                      {r.employeeCode}
                      {r.isContractor ? ' · Contractor' : ''}
                    </div>
                  </td>
                  <td style={td}>{r.department ?? '—'}</td>
                  <td style={{ ...td, fontFamily: 'monospace' }}>
                    {r.pan ? (showPans ? r.pan : maskPan(r.pan)) : <span style={{ ...subLine, fontFamily: 'inherit' }}>Not on record</span>}
                    {r.pan && !r.hasValidPan && <div style={{ ...subLine, color: '#b91c1c', fontFamily: 'inherit' }}>Not a valid PAN</div>}
                  </td>
                  <td style={td}>
                    <select
                      value={choice ?? ''}
                      disabled={me || saving}
                      title={me ? 'Another admin marks your PAN status.' : undefined}
                      onChange={(e) => choose(r.employeeId, (e.target.value || null) as Choice)}
                      style={{ ...control, width: 140, height: 32 }}
                      aria-label={`PAN status for ${r.fullName}`}
                    >
                      <option value="">Not checked</option>
                      <option value="operative">Operative</option>
                      <option value="inoperative">Inoperative</option>
                    </select>
                    {failed[r.employeeId] && <div style={{ ...subLine, color: '#be123c', marginTop: 3 }}>{failed[r.employeeId]}</div>}
                  </td>
                  <td style={td}>
                    {r.checkedAt ? (
                      <>
                        {r.checkedAt.slice(0, 10)}
                        {r.checkedBy && <div style={subLine}>by {r.checkedBy}</div>}
                      </>
                    ) : (
                      <span style={subLine}>—</span>
                    )}
                  </td>
                  <td style={td}>
                    <TdsTag row={r} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** "Normal" or "Higher", with why. Reflects what is saved, not unsaved choices. */
export function TdsTag({ row }: { row: Pick<PanStatusRow, 'higherTds' | 'isContractor'> }) {
  if (!row.higherTds) return <span style={tag('#f0fdf4', '#166534')}>Normal</span>
  return (
    <span style={tag('#fee2e2', '#b91c1c')} title={row.higherTds === 'missing' ? 'No valid PAN on record' : 'PAN marked inoperative'}>
      Higher{row.isContractor ? ' (20%)' : ''} · {row.higherTds === 'missing' ? 'no PAN' : 'inoperative'}
    </span>
  )
}

function Note({ tone, children, onDismiss }: { tone: 'good' | 'bad'; children: React.ReactNode; onDismiss: () => void }) {
  const p = tone === 'good' ? { bg: '#f0fdf4', border: '#bbf7d0', fg: '#166534' } : { bg: '#fef2f2', border: '#fecaca', fg: '#991b1b' }
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} style={{ background: p.bg, border: `1px solid ${p.border}`, color: p.fg, padding: '10px 14px', borderRadius: 10, marginBottom: 12, fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <div>{children}</div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" style={{ border: 'none', background: 'none', cursor: 'pointer', color: p.fg }}>✕</button>
    </div>
  )
}

const label = (c: Choice) => (c === 'operative' ? 'Operative' : c === 'inoperative' ? 'Inoperative' : 'Not checked')

// ---- styles ---------------------------------------------------------------------

const hint: React.CSSProperties = {
  background: '#f8fafc',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: 10,
  padding: '10px 14px',
  fontSize: 12.5,
  color: 'var(--muted, #475569)',
  marginBottom: 12,
  lineHeight: 1.5,
}
const toolbar: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  flexWrap: 'wrap',
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderBottom: 'none',
  borderRadius: '12px 12px 0 0',
  padding: '12px 16px',
}
const tableWrap: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: '0 0 12px 12px',
  overflow: 'auto',
  maxHeight: 'calc(100vh - 260px)',
}
const control: React.CSSProperties = {
  height: 36,
  boxSizing: 'border-box',
  padding: '0 10px',
  margin: 0,
  fontSize: 12.5,
  borderRadius: 7,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
}
const checkbox: React.CSSProperties = { width: 'auto', padding: 0, margin: 0, cursor: 'pointer' }
const th: React.CSSProperties = {
  padding: '10px',
  fontWeight: 700,
  fontSize: 11.5,
  textAlign: 'left',
  whiteSpace: 'nowrap',
  color: 'var(--muted, #64748b)',
  background: '#f8fafc',
  borderBottom: '1px solid var(--line, #e2e8f0)',
  position: 'sticky',
  top: 0,
  zIndex: 2,
}
const td: React.CSSProperties = { padding: '8px 10px', verticalAlign: 'top', borderBottom: '1px solid var(--line, #eef2f7)' }
const subLine: React.CSSProperties = { fontSize: 11.5, color: 'var(--muted, #64748b)' }
const smallBtn: React.CSSProperties = {
  padding: '7px 12px',
  borderRadius: 7,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
}
const primaryBtn: React.CSSProperties = { padding: '9px 16px', borderRadius: 8, border: 'none', color: '#fff', fontSize: 13, fontWeight: 700 }
const chip: React.CSSProperties = {
  padding: '5px 12px',
  borderRadius: 16,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  color: 'var(--muted, #475569)',
}
const chipOn: React.CSSProperties = { background: '#0284c7', borderColor: '#0284c7', color: '#fff' }
const emptyBox: React.CSSProperties = { padding: 40, textAlign: 'center', color: 'var(--muted, #64748b)' }
const tag = (bg: string, fg: string): React.CSSProperties => ({
  fontSize: 11,
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 10,
  background: bg,
  color: fg,
  whiteSpace: 'nowrap',
})
