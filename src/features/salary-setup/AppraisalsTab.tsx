import React, { useEffect, useMemo, useState } from 'react'
import { formatInr } from '../../shared/lib/format'
import { calculatePt, formulaComponents } from '../employees'
import { salarySetupApi } from './salary-setup.api'
import type { AppraisalEmployeeRow, AppraisalTimelineEntry, AppraisalsView, TimelineKind } from './salary-setup.types'

/**
 * Appraisals: enter one person's new CTC from the 1st of a month, and see
 * everyone's pay history as a timeline.
 *
 * An appraisal is a salary revision marked as such. Payroll pays each month at
 * the salary in force that month, so the months before it keep the old pay; the
 * payslips simply show the new salary from the month it starts. An appraisal
 * saved for a later month shows as "Upcoming" until that month arrives.
 */
export function AppraisalsTab() {
  const [view, setView] = useState<AppraisalsView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showAmounts, setShowAmounts] = useState(false)

  // The form
  const [employeeId, setEmployeeId] = useState<number | null>(null)
  const [month, setMonth] = useState('')
  const [ctcText, setCtcText] = useState('')
  const [pctText, setPctText] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  // The history list
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('ALL')
  const [open, setOpen] = useState<number | null>(null)
  const [appraisalFilter, setAppraisalFilter] = useState<AppraisalFilter>('all')
  const [fromMonth, setFromMonth] = useState('')
  const [toMonth, setToMonth] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())

  useEffect(() => {
    let live = true
    salarySetupApi
      .appraisals()
      .then((data) => {
        if (live) setView(data)
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : 'Could not load appraisals.')
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [])

  const months = useMemo(() => (view ? monthsBetween(view.earliestMonth, view.latestMonth) : []), [view])
  const nextMonth = view ? shiftMonth(view.today.slice(0, 7), 1) : ''
  const chosenMonth = month || nextMonth

  const person = view?.rows.find((r) => r.employeeId === employeeId) ?? null
  const selfChosen = person != null && view != null && person.employeeId === view.viewerId
  // What the appraisal is measured against: the pay before the chosen month.
  const basis = person ? basisBefore(person, chosenMonth) : null

  const newCtc = Number(ctcText) || 0
  const amt = (n: number | null | undefined) => (n == null ? '—' : showAmounts ? formatInr(n) : '••••••')

  const pick = (id: number) => {
    setEmployeeId(id)
    setCtcText('')
    setPctText('')
    setNotice(null)
    setError(null)
  }

  const onCtc = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10)
    setCtcText(digits)
    const n = Number(digits)
    setPctText(basis && n > 0 ? String(round1(((n - basis) / basis) * 100)) : '')
  }

  const onPct = (raw: string) => {
    const clean = raw.replace(/[^\d.-]/g, '').slice(0, 6)
    setPctText(clean)
    const pct = Number(clean)
    if (basis && clean !== '' && clean !== '-' && Number.isFinite(pct)) setCtcText(String(Math.round(basis * (1 + pct / 100))))
  }

  const problem = !person
    ? 'Choose the employee'
    : selfChosen
      ? 'Another admin enters your appraisal'
      : basis == null
        ? 'No salary on record before this month — set it on the Salary setup tab first'
        : newCtc <= 0
          ? 'Enter the new annual CTC or the hike %'
          : newCtc === basis
            ? 'The new CTC is the same as the current one'
            : note.length > 255
              ? 'Note is too long'
              : null

  const save = async () => {
    if (!person || problem) return
    setSaving(true)
    setError(null)
    try {
      const row = await salarySetupApi.saveAppraisal({
        employeeId: person.employeeId,
        effectiveMonth: chosenMonth,
        newCtc,
        note: note.trim() || null,
      })
      setView((v) => (v ? { ...v, rows: v.rows.map((r) => (r.employeeId === row.employeeId ? row : r)) } : v))
      setNotice(
        `Appraisal saved for ${row.fullName} from ${monthName(chosenMonth)}. If that month's payroll is already calculated, press Refresh on Payroll register for it.`,
      )
      setOpen(row.employeeId)
      setCtcText('')
      setPctText('')
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the appraisal.')
    } finally {
      setSaving(false)
    }
  }

  const departments = useMemo(
    () => [...new Set((view?.rows ?? []).map((r) => r.department).filter((d): d is string => Boolean(d)))].sort(),
    [view],
  )
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const ranged = Boolean(fromMonth || toMonth)
    return (view?.rows ?? []).filter((r) => {
      if (department !== 'ALL' && r.department !== department) return false
      if (q && !`${r.fullName} ${r.employeeCode} ${r.designation ?? ''}`.toLowerCase().includes(q)) return false
      const inRange = appraisalsIn(r, fromMonth, toMonth)
      switch (appraisalFilter) {
        case 'appraised':
          return inRange.some((t) => !t.startsLater)
        case 'upcoming':
          return inRange.some((t) => t.startsLater)
        case 'none':
          return !r.timeline.some((t) => t.kind === 'appraisal')
        default:
          return ranged ? inRange.length > 0 : true
      }
    })
  }, [view, search, department, appraisalFilter, fromMonth, toMonth])

  const filtersOn = appraisalFilter !== 'all' || Boolean(fromMonth || toMonth) || department !== 'ALL' || search.trim() !== ''
  const clearFilters = () => {
    setAppraisalFilter('all')
    setFromMonth('')
    setToMonth('')
    setDepartment('ALL')
    setSearch('')
  }
  const allShownSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.employeeId))
  const toggleAllShown = () =>
    setSelected((s) => {
      const next = new Set(s)
      for (const r of filtered) {
        if (allShownSelected) next.delete(r.employeeId)
        else next.add(r.employeeId)
      }
      return next
    })
  const toggleOne = (id: number) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const selectedRows = (view?.rows ?? []).filter((r) => selected.has(r.employeeId))

  if (loading) return <div style={emptyBox}>Loading appraisals…</div>
  if (!view) return <div style={emptyBox}>{error ?? 'Could not load appraisals.'}</div>

  return (
    <div>
      {error && <Note tone="bad" onDismiss={() => setError(null)}>{error}</Note>}
      {notice && <Note tone="good" onDismiss={() => setNotice(null)}>{notice}</Note>}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
        <button type="button" style={smallBtn} onClick={() => setShowAmounts((s) => !s)}>
          {showAmounts ? 'Hide amounts' : 'Show amounts'}
        </button>
      </div>

      {/* New appraisal */}
      <section style={card}>
        <h3 style={cardTitle}>New appraisal</h3>
        <div style={formGrid}>
          <Field label="Employee">
            <EmployeePicker rows={view.rows} value={employeeId} onPick={pick} />
          </Field>
          <Field label="Starts from">
            <select value={chosenMonth} onChange={(e) => {
                // The "before" pay can differ by month, so the figures start again.
                setMonth(e.target.value)
                setCtcText('')
                setPctText('')
              }} style={control}>
              {months.map((m) => (
                <option key={m} value={m}>
                  1 {monthName(m)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="New annual CTC (₹)">
            <input
              inputMode="numeric"
              value={ctcText}
              placeholder={showAmounts ? 'e.g. 660000' : 'Show amounts to enter'}
              disabled={!showAmounts || !person}
              onChange={(e) => onCtc(e.target.value)}
              style={control}
            />
          </Field>
          <Field label="Hike %">
            <input
              inputMode="decimal"
              value={pctText}
              placeholder="e.g. 10"
              disabled={!showAmounts || !person || basis == null}
              onChange={(e) => onPct(e.target.value)}
              style={control}
            />
          </Field>
          <Field label="Note" wide>
            <input
              value={note}
              maxLength={255}
              placeholder="e.g. Annual appraisal 2027"
              onChange={(e) => setNote(e.target.value)}
              style={control}
            />
          </Field>
        </div>

        {person && (
          <div style={previewBox}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>
              {person.fullName} · {person.employeeCode}
              {person.isContractor && <span style={tag('#e0f2fe', '#0369a1')}>Contractor · 1% TDS, no PF</span>}
            </div>
            <div style={subLine}>
              Current CTC {amt(person.currentCtc)}
              {person.currentSince ? ` since ${fmtDate(person.currentSince)}` : ''}
              {person.lastAppraisal ? ` · last appraisal ${fmtDate(person.lastAppraisal.effectiveFrom)}` : ' · no appraisal yet'}
              {person.upcomingAppraisal ? ` · upcoming ${fmtDate(person.upcomingAppraisal.effectiveFrom)}` : ''}
            </div>
            {basis != null && newCtc > 0 && newCtc !== basis && (
              <Preview basis={basis} newCtc={newCtc} person={person} show={showAmounts} month={chosenMonth} />
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <button
            type="button"
            onClick={save}
            disabled={Boolean(problem) || saving}
            style={{ ...primaryBtn, background: problem || saving ? '#94a3b8' : '#0284c7', cursor: problem || saving ? 'not-allowed' : 'pointer' }}
          >
            {saving ? 'Saving…' : 'Save appraisal'}
          </button>
          {problem && person && <span style={{ ...subLine, color: '#b45309' }}>{problem}</span>}
          {!showAmounts && <span style={subLine}>Click “Show amounts” to enter figures.</span>}
        </div>
        <div style={{ ...subLine, marginTop: 8 }}>
          Starts on the 1st of the month. Payroll pays the new salary from that month; earlier months keep the old pay.
          To correct an appraisal, save it again with the same start month — the new figure replaces the old one.
        </div>
      </section>

      {/* History */}
      <section style={{ ...card, padding: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 16px 6px' }}>
          <h3 style={{ ...cardTitle, margin: 0, flex: 1 }}>Appraisal history</h3>
          <input
            placeholder="Search name, code, title…"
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
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '0 16px 12px' }}>
          <select
            value={appraisalFilter}
            onChange={(e) => setAppraisalFilter(e.target.value as AppraisalFilter)}
            style={{ ...control, width: 230 }}
            aria-label="Appraisal filter"
          >
            <option value="all">All employees</option>
            <option value="appraised">Appraised (already effective)</option>
            <option value="upcoming">Upcoming (saved for a later month)</option>
            <option value="none">Not appraised yet</option>
          </select>
          <span style={subLine}>Effective from</span>
          <input type="month" value={fromMonth} onChange={(e) => setFromMonth(e.target.value)} style={{ ...control, width: 150 }} aria-label="From month" />
          <span style={subLine}>to</span>
          <input type="month" value={toMonth} onChange={(e) => setToMonth(e.target.value)} style={{ ...control, width: 150 }} aria-label="To month" />
          {filtersOn && (
            <button type="button" style={smallBtn} onClick={clearFilters}>
              Clear filters
            </button>
          )}
          <div style={{ flex: 1 }} />
          <span style={subLine}>
            Showing {filtered.length} of {view.rows.length}
          </span>
          <button
            type="button"
            style={smallBtn}
            disabled={!showAmounts || filtered.length === 0}
            title={showAmounts ? 'Appraisals of the employees shown, within the dates chosen' : 'Show amounts to download'}
            onClick={() => downloadCsv(filtered, fromMonth, toMonth, 'appraisals-filtered.csv')}
          >
            Download shown ({filtered.length})
          </button>
          <button
            type="button"
            style={smallBtn}
            disabled={!showAmounts || selectedRows.length === 0}
            title={showAmounts ? 'Appraisals of the ticked employees' : 'Show amounts to download'}
            onClick={() => downloadCsv(selectedRows, '', '', 'appraisals-selected.csv')}
          >
            Download selected ({selectedRows.length})
          </button>
        </div>
        <div style={{ overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ ...th, width: 36 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all shown"
                    checked={allShownSelected}
                    onChange={toggleAllShown}
                    style={{ width: 'auto', margin: 0 }}
                  />
                </th>
                <th style={th}>Employee</th>
                <th style={th}>Department</th>
                <th style={thNum}>Current CTC</th>
                <th style={th}>Since</th>
                <th style={th}>Last appraisal</th>
                <th style={thNum}>Appraisals</th>
                <th style={th} />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ ...td, textAlign: 'center', padding: 30, color: 'var(--muted, #64748b)' }}>
                    No employees match.
                  </td>
                </tr>
              )}
              {filtered.map((r) => (
                <React.Fragment key={r.employeeId}>
                  <tr style={{ background: open === r.employeeId || selected.has(r.employeeId) ? '#f0f9ff' : undefined }}>
                    <td style={td}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.fullName}`}
                        checked={selected.has(r.employeeId)}
                        onChange={() => toggleOne(r.employeeId)}
                        style={{ width: 'auto', margin: 0 }}
                      />
                    </td>
                    <td style={td}>
                      <div style={{ fontWeight: 600 }}>{r.fullName}</div>
                      <div style={subLine}>{r.employeeCode}{r.designation ? ` · ${r.designation}` : ''}</div>
                    </td>
                    <td style={td}>{r.department ?? '—'}</td>
                    <td style={tdNum}>{amt(r.currentCtc)}</td>
                    <td style={td}>{r.currentSince ? fmtDate(r.currentSince) : '—'}</td>
                    <td style={td}>
                      {r.lastAppraisal ? (
                        <>
                          {fmtDate(r.lastAppraisal.effectiveFrom)}
                          {r.lastAppraisal.increasePct != null && <span style={subLine}> · {signedPct(r.lastAppraisal.increasePct)}</span>}
                        </>
                      ) : (
                        <span style={subLine}>None yet</span>
                      )}
                      {r.upcomingAppraisal && (
                        <div>
                          <span style={tag('#ede9fe', '#6d28d9')}>
                            Upcoming {fmtDate(r.upcomingAppraisal.effectiveFrom)}
                            {r.upcomingAppraisal.increasePct != null ? ` · ${signedPct(r.upcomingAppraisal.increasePct)}` : ''}
                          </span>
                        </div>
                      )}
                    </td>
                    <td style={tdNum}>{r.appraisalCount}</td>
                    <td style={{ ...td, whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button type="button" style={linkBtn} onClick={() => setOpen(open === r.employeeId ? null : r.employeeId)}>
                        {open === r.employeeId ? 'Hide history' : 'History'}
                      </button>
                      {r.employeeId !== view.viewerId && (
                        <button
                          type="button"
                          style={linkBtn}
                          onClick={() => {
                            pick(r.employeeId)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                        >
                          Appraise
                        </button>
                      )}
                    </td>
                  </tr>
                  {open === r.employeeId && (
                    <tr>
                      <td colSpan={8} style={{ ...td, background: '#f8fafc' }}>
                        <Timeline entries={r.timeline} amt={amt} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

type AppraisalFilter = 'all' | 'appraised' | 'upcoming' | 'none'

// ---- pieces ---------------------------------------------------------------------

/** Type to search, pick from the list. */
function EmployeePicker({ rows, value, onPick }: { rows: AppraisalEmployeeRow[]; value: number | null; onPick: (id: number) => void }) {
  const chosen = rows.find((r) => r.employeeId === value)
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const q = text.trim().toLowerCase()
  const matches = rows
    .filter((r) => !q || `${r.fullName} ${r.employeeCode} ${r.department ?? ''}`.toLowerCase().includes(q))
    .slice(0, 8)

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={focused ? text : chosen ? `${chosen.fullName} (${chosen.employeeCode})` : text}
        placeholder="Search by name or code"
        onFocus={() => {
          setFocused(true)
          setText('')
        }}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        onChange={(e) => setText(e.target.value)}
        style={control}
        aria-label="Employee"
      />
      {focused && (
        <div style={dropdown} role="listbox">
          {matches.length === 0 && <div style={{ ...subLine, padding: 10 }}>No match</div>}
          {matches.map((r) => (
            <button
              key={r.employeeId}
              type="button"
              role="option"
              aria-selected={r.employeeId === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(r.employeeId)
                setFocused(false)
              }}
              style={optionBtn}
            >
              <span style={{ fontWeight: 600 }}>{r.fullName}</span>
              <span style={subLine}> · {r.employeeCode}{r.department ? ` · ${r.department}` : ''}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Old vs new, as the person will be paid. */
function Preview({ basis, newCtc, person, show, month }: { basis: number; newCtc: number; person: AppraisalEmployeeRow; show: boolean; month: string }) {
  const before = monthly(basis, person)
  const after = monthly(newCtc, person)
  const money = (n: number) => (show ? formatInr(n) : '••••••')
  const diff = newCtc - basis
  const pct = round1((diff / basis) * 100)
  return (
    <table style={{ marginTop: 10, borderCollapse: 'collapse', fontSize: 12.5 }}>
      <tbody>
        <PreviewRow label="Annual CTC" before={money(basis)} after={money(newCtc)} extra={`${diff >= 0 ? '+' : '−'}${money(Math.abs(diff))} (${signedPct(pct)})`} />
        <PreviewRow label={person.isContractor ? 'Monthly fee' : 'Monthly gross'} before={money(before.gross)} after={money(after.gross)} />
        <PreviewRow label={person.isContractor ? 'Monthly net (before 1% TDS)' : 'Monthly net (before TDS)'} before={money(before.net)} after={money(after.net)} />
        <tr>
          <td colSpan={3} style={{ ...subLine, paddingTop: 6 }}>
            New salary paid from {monthName(month)}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function PreviewRow({ label, before, after, extra }: { label: string; before: string; after: string; extra?: string }) {
  return (
    <tr>
      <td style={{ padding: '3px 14px 3px 0', color: 'var(--muted, #64748b)' }}>{label}</td>
      <td style={{ padding: '3px 8px', textAlign: 'right' }}>{before}</td>
      <td style={{ padding: '3px 8px' }}>→</td>
      <td style={{ padding: '3px 8px', textAlign: 'right', fontWeight: 700 }}>{after}</td>
      {extra && <td style={{ padding: '3px 8px', color: '#15803d', fontWeight: 600 }}>{extra}</td>}
    </tr>
  )
}

const KIND_LABEL: Record<TimelineKind, { text: string; bg: string; fg: string }> = {
  appraisal: { text: 'Appraisal', bg: '#dcfce7', fg: '#166534' },
  joining: { text: 'Joining salary', bg: '#e0f2fe', fg: '#0369a1' },
  revision: { text: 'Salary update', bg: '#f1f5f9', fg: '#475569' },
}

/** The person's pay journey, newest first. */
function Timeline({ entries, amt }: { entries: AppraisalTimelineEntry[]; amt: (n: number | null) => string }) {
  if (entries.length === 0) return <div style={subLine}>No salary on record yet.</div>
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: '4px 0 4px 14px', borderLeft: '2px solid #cbd5e1' }}>
      {entries.map((t) => {
        const k = KIND_LABEL[t.kind]
        return (
          <li key={t.effectiveFrom} style={{ position: 'relative', padding: '6px 0 10px 12px' }}>
            <span style={{ position: 'absolute', left: -21, top: 10, width: 12, height: 12, borderRadius: 6, background: k.fg }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <b>{fmtDate(t.effectiveFrom)}</b>
              <span style={tag(k.bg, k.fg)}>{k.text}</span>
              {t.startsLater && <span style={tag('#ede9fe', '#6d28d9')}>Starts later</span>}
              {t.isPlaceholder && <span style={tag('#fef3c7', '#b45309')}>Dummy figure</span>}
            </div>
            <div style={{ marginTop: 3 }}>
              {t.previousCtc != null ? (
                <>
                  {amt(t.previousCtc)} → <b>{amt(t.ctc)}</b>
                  {t.increasePct != null && (
                    <span style={{ color: t.increasePct >= 0 ? '#15803d' : '#b91c1c', fontWeight: 600 }}> {signedPct(t.increasePct)}</span>
                  )}
                </>
              ) : (
                <>Annual CTC <b>{amt(t.ctc)}</b></>
              )}
            </div>
            {(t.note || t.enteredBy) && (
              <div style={subLine}>
                {t.note}
                {t.note && t.enteredBy ? ' · ' : ''}
                {t.enteredBy ? `entered by ${t.enteredBy}` : ''}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: wide ? '1 / -1' : undefined }}>
      <span style={fieldLabel}>{label}</span>
      {children}
    </label>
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

// ---- helpers --------------------------------------------------------------------

/** The CTC an appraisal starting in `month` is measured against. */
function basisBefore(row: AppraisalEmployeeRow, month: string): number | null {
  const start = `${month}-01`
  const before = row.timeline.find((t) => t.effectiveFrom < start && !t.isPlaceholder)
  return before ? before.ctc : null
}

/** Monthly gross and net before TDS, by the same formula payroll uses. */
function monthly(ctc: number, row: AppraisalEmployeeRow) {
  if (row.isContractor) {
    const fee = Math.round(ctc / 12)
    return { gross: fee, net: fee }
  }
  const c = formulaComponents(ctc)
  const gross = c.basicM + c.hraM + c.specialM
  const pt = c.professionalTaxM ?? calculatePt(row.workState, gross)
  return { gross, net: gross - c.employeePfM - pt }
}

/** Appraisals of these employees (within the months, when given), one line each. */
function appraisalsIn(row: AppraisalEmployeeRow, fromMonth: string, toMonth: string): AppraisalTimelineEntry[] {
  return row.timeline.filter((t) => {
    if (t.kind !== 'appraisal') return false
    const m = t.effectiveFrom.slice(0, 7)
    return (!fromMonth || m >= fromMonth) && (!toMonth || m <= toMonth)
  })
}

/**
 * Appraisal records only (not joining salaries or other updates). Someone with
 * no appraisal in range still gets one line, so a ticked person is never missing.
 */
function downloadCsv(rows: AppraisalEmployeeRow[], fromMonth: string, toMonth: string, fileName: string) {
  const header = [
    'Employee code', 'Name', 'Department', 'Designation', 'Current CTC', 'Effective from', 'Status',
    'Previous CTC', 'New CTC', 'Increase', 'Increase %', 'Note', 'Entered by',
  ]
  const lines = [header]
  const num = (n: number | null) => (n == null ? '' : String(n))
  for (const r of rows) {
    const base = [r.employeeCode, r.fullName, r.department ?? '', r.designation ?? '', num(r.currentCtc)]
    const appraisals = appraisalsIn(r, fromMonth, toMonth)
    if (appraisals.length === 0) {
      lines.push([...base, '', 'No appraisal', '', '', '', '', '', ''])
      continue
    }
    for (const t of appraisals) {
      lines.push([
        ...base,
        t.effectiveFrom,
        t.startsLater ? 'Upcoming' : 'Effective',
        num(t.previousCtc),
        String(t.ctc),
        num(t.increase),
        num(t.increasePct),
        t.note ?? '',
        t.enteredBy ?? '',
      ])
    }
  }
  const csv = lines.map((l) => l.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

const round1 = (n: number) => Math.round(n * 10) / 10
const signedPct = (n: number) => `${n > 0 ? '+' : ''}${n}%`

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let m = from; m <= to && out.length < 24; m = shiftMonth(m, 1)) out.push(m)
  return out
}

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ---- styles ---------------------------------------------------------------------

const card: React.CSSProperties = {
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: 12,
  padding: '14px 16px',
  marginBottom: 14,
}
const cardTitle: React.CSSProperties = { fontSize: 15, fontWeight: 700, margin: '0 0 12px', color: 'var(--ink, #0f172a)' }
const formGrid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }
const fieldLabel: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--muted, #64748b)', textTransform: 'uppercase', letterSpacing: 0.3 }
const control: React.CSSProperties = {
  height: 36,
  boxSizing: 'border-box',
  padding: '0 10px',
  margin: 0,
  fontSize: 13,
  borderRadius: 7,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
}
const previewBox: React.CSSProperties = { marginTop: 12, padding: '10px 14px', background: '#f8fafc', border: '1px solid var(--line, #e2e8f0)', borderRadius: 10 }
const dropdown: React.CSSProperties = {
  position: 'absolute',
  top: 38,
  left: 0,
  right: 0,
  zIndex: 20,
  background: '#fff',
  border: '1px solid var(--line, #cbd5e1)',
  borderRadius: 8,
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
  maxHeight: 300,
  overflow: 'auto',
}
const optionBtn: React.CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: '8px 10px',
  border: 'none',
  borderBottom: '1px solid #f1f5f9',
  background: '#fff',
  cursor: 'pointer',
  fontSize: 13,
}
const th: React.CSSProperties = {
  padding: '10px',
  fontWeight: 700,
  fontSize: 11.5,
  textAlign: 'left',
  whiteSpace: 'nowrap',
  color: 'var(--muted, #64748b)',
  background: '#f8fafc',
  borderTop: '1px solid var(--line, #e2e8f0)',
  borderBottom: '1px solid var(--line, #e2e8f0)',
}
const thNum: React.CSSProperties = { ...th, textAlign: 'right' }
const td: React.CSSProperties = { padding: '9px 10px', verticalAlign: 'top', borderBottom: '1px solid var(--line, #eef2f7)' }
const tdNum: React.CSSProperties = { ...td, textAlign: 'right' }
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
const linkBtn: React.CSSProperties = { ...smallBtn, padding: '4px 10px', marginLeft: 6 }
const primaryBtn: React.CSSProperties = { padding: '9px 18px', borderRadius: 8, border: 'none', color: '#fff', fontSize: 13, fontWeight: 700 }
const emptyBox: React.CSSProperties = { padding: 40, textAlign: 'center', color: 'var(--muted, #64748b)' }
const tag = (bg: string, fg: string): React.CSSProperties => ({
  fontSize: 10.5,
  fontWeight: 600,
  padding: '1px 7px',
  borderRadius: 10,
  background: bg,
  color: fg,
  marginLeft: 6,
})
