import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PageHero } from '../../shared/ui/PageHero'
import { EyeToggleIcon } from '../../shared/ui/MaskedField'
import { formatInr } from '../../shared/lib/format'
import type { SalaryField } from '../employees'
import { AppraisalsTab } from './AppraisalsTab'
import { PanStatusTab } from './PanStatusTab'
import { salarySetupApi } from './salary-setup.api'
import {
  type Draft,
  draftError,
  initialDraft,
  isDirty,
  toInput,
  totals,
  withAutoPt,
  withComponent,
  withCtc,
  withFormula,
  withRaise,
} from './salary-setup.draft'
import type { SalarySetupRow, SalarySetupView } from './salary-setup.types'

type Show = 'all' | 'none' | 'placeholder' | 'changed'
type Tab = 'setup' | 'appraisals' | 'pan'

/** ?tab=appraisals or ?tab=pan opens straight on that tab. */
const initialTab = (): Tab => {
  const t = new URLSearchParams(window.location.search).get('tab')
  return t === 'appraisals' || t === 'pan' ? t : 'setup'
}
type RowStatus = { ok: boolean; message: string }

/**
 * Salary setup: every current employee's pay in one table, edited in the row.
 *
 * A row you change is ticked for you. "Update" saves that row; "Update
 * selected" saves every ticked row that has a change. Each save is a new pay
 * revision from the row's "Effective from" date — earlier months keep the pay
 * they were worked at, and Payroll picks the new figure up on its next Refresh.
 */
export function SalarySetupPage() {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [view, setView] = useState<SalarySetupView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  // The source of truth while typing; state mirrors it for rendering. Every
  // write goes through the ref first, so several edits in one tick compose.
  const draftsRef = useRef(drafts)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [saving, setSaving] = useState<Set<number>>(new Set())
  const [status, setStatus] = useState<Record<number, RowStatus>>({})

  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('ALL')
  const [category, setCategory] = useState('ALL')
  const [show, setShow] = useState<Show>('all')
  const [showAll, setShowAll] = useState(false)

  const [bulkDate, setBulkDate] = useState('')
  const [bulkPct, setBulkPct] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await salarySetupApi.list()
      setView(data)
      setError(null)
      return data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load salaries.')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const today = view?.today ?? new Date().toISOString().slice(0, 10)
  const rows = useMemo(() => view?.rows ?? [], [view])
  const byId = useMemo(() => new Map(rows.map((r) => [r.employeeId, r])), [rows])
  const starts = useMemo(() => new Map(rows.map((r) => [r.employeeId, initialDraft(r, today)])), [rows, today])
  const isSelf = useCallback((id: number) => id === view?.viewerId, [view])

  const draftOf = useCallback((id: number) => drafts[id] ?? starts.get(id)!, [drafts, starts])
  const dirtyIds = useMemo<number[]>(
    () => Object.keys(drafts).map(Number).filter((id) => starts.has(id) && isDirty(drafts[id], starts.get(id)!)),
    [drafts, starts],
  )
  const dirtySet = useMemo(() => new Set(dirtyIds), [dirtyIds])

  /**
   * Change one row. A row whose pay now differs is ticked; one put back to
   * what is saved is unticked. A date-only change leaves the tick alone.
   */
  const update = useCallback(
    (id: number, fn: (d: Draft) => Draft) => {
      const start = starts.get(id)
      if (!start) return
      const base = draftsRef.current[id] ?? start
      const next = fn(base)
      draftsRef.current = { ...draftsRef.current, [id]: next }
      setDrafts(draftsRef.current)
      const wasDirty = isDirty(base, start)
      const dirty = isDirty(next, start)
      if (dirty !== wasDirty) {
        setSelected((prev) => {
          const s = new Set(prev)
          if (dirty) s.add(id)
          else s.delete(id)
          return s
        })
      }
      setStatus((prev) => {
        if (!prev[id]) return prev
        const rest = { ...prev }
        delete rest[id]
        return rest
      })
    },
    [starts],
  )

  const reveal = useCallback(() => setShowAll(true), [])

  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const s = new Set(prev)
      if (s.has(id)) s.delete(id)
      else s.add(id)
      return s
    })
  }, [])

  const departments = useMemo(
    () => [...new Set(rows.map((r) => r.department).filter((d): d is string => Boolean(d)))].sort(),
    [rows],
  )
  const categories = useMemo(
    () => [...new Set(rows.map((r) => r.category).filter((c): c is string => Boolean(c)))].sort(),
    [rows],
  )

  const counts = useMemo(
    () => ({
      none: rows.filter((r) => !r.current).length,
      placeholder: rows.filter((r) => r.current?.isPlaceholder).length,
    }),
    [rows],
  )

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const dirty = new Set(dirtyIds)
    return rows.filter((r) => {
      if (department !== 'ALL' && r.department !== department) return false
      if (category !== 'ALL' && (r.category ?? '') !== category) return false
      if (show === 'none' && r.current) return false
      if (show === 'placeholder' && !r.current?.isPlaceholder) return false
      if (show === 'changed' && !dirty.has(r.employeeId)) return false
      if (q && !`${r.fullName} ${r.employeeCode} ${r.designation ?? ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [rows, search, department, category, show, dirtyIds])

  const selectableVisible = visible.filter((r) => !isSelf(r.employeeId))
  const allVisibleSelected =
    selectableVisible.length > 0 && selectableVisible.every((r) => selected.has(r.employeeId))

  const toggleAllVisible = () => {
    setSelected((prev) => {
      const s = new Set(prev)
      for (const r of selectableVisible) {
        if (allVisibleSelected) s.delete(r.employeeId)
        else s.add(r.employeeId)
      }
      return s
    })
  }

  // ---- saving ---------------------------------------------------------------

  const save = async (ids: number[]) => {
    setNotice(null)
    setError(null)
    const dirty = new Set(dirtyIds)
    const unchanged = ids.filter((id) => !dirty.has(id))
    const invalid = ids.filter((id) => dirty.has(id) && draftError(draftOf(id)))
    const ready = ids.filter((id) => dirty.has(id) && !draftError(draftOf(id)) && !isSelf(id))

    if (ready.length === 0) {
      setError(
        invalid.length
          ? `Nothing saved — ${invalid.length} selected ${invalid.length === 1 ? 'row has' : 'rows have'} a problem shown in red.`
          : 'Nothing to save — the selected rows have no changes.',
      )
      return
    }
    if (ready.length > 1) {
      const ok = window.confirm(
        `Save new salary for ${ready.length} people?\n\nEach applies from the date in its "Effective from" column.`,
      )
      if (!ok) return
    }

    setSaving((prev) => new Set([...prev, ...ready]))
    try {
      const { results } = await salarySetupApi.save(ready.map((id) => toInput(id, draftOf(id))))
      const okIds = results.filter((r) => r.ok).map((r) => r.employeeId)
      const failed = results.filter((r) => !r.ok)

      setStatus((prev) => {
        const next = { ...prev }
        for (const id of okIds) next[id] = { ok: true, message: 'Saved' }
        for (const f of failed) next[f.employeeId] = { ok: false, message: f.error ?? 'Not saved' }
        return next
      })

      // The saved figures become the new starting point for those rows.
      await load()
      const okSet = new Set(okIds)
      draftsRef.current = Object.fromEntries(
        Object.entries(draftsRef.current).filter(([id]) => !okSet.has(Number(id))),
      )
      setDrafts(draftsRef.current)
      setSelected((prev) => new Set([...prev].filter((id) => !okSet.has(id))))

      const parts = [`${okIds.length} saved`]
      if (failed.length) parts.push(`${failed.length} not saved (see the rows in red)`)
      if (invalid.length) parts.push(`${invalid.length} skipped with a problem`)
      if (unchanged.length) parts.push(`${unchanged.length} unchanged skipped`)
      if (failed.length) setError(parts.join(' · '))
      else setNotice(`${parts.join(' · ')}. Payroll uses the new figures from the next Refresh.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setSaving((prev) => new Set([...prev].filter((id) => !ready.includes(id))))
    }
  }

  // Rows are memoised; a stable handler keeps typing in one row from redrawing all of them.
  const saveRef = useRef(save)
  useLayoutEffect(() => {
    saveRef.current = save
  })
  const saveOne = useCallback((id: number) => void saveRef.current([id]), [])

  // ---- bulk tools -----------------------------------------------------------

  const selectedIds = [...selected].filter((id) => byId.has(id) && !isSelf(id))

  const applyDate = () => {
    if (!bulkDate) return
    for (const id of selectedIds) update(id, (d) => ({ ...d, effectiveFrom: bulkDate }))
    setNotice(`Effective from set to ${bulkDate} on ${selectedIds.length} selected rows. Nothing is saved yet.`)
  }

  const applyRaise = () => {
    const pct = Number(bulkPct)
    if (!Number.isFinite(pct) || pct === 0 || pct < -90 || pct > 300) {
      setError('Enter a percentage between -90 and 300, e.g. 10 for a 10% raise.')
      return
    }
    let changed = 0
    for (const id of selectedIds) {
      if (draftOf(id).ctc > 0) {
        update(id, (d) => withRaise(d, pct))
        changed++
      }
    }
    setNotice(
      `CTC changed by ${pct}% on ${changed} rows (components recalculated from the formula). Check them, then Update selected.`,
    )
  }

  const selectedDirty = selectedIds.filter((id) => dirtySet.has(id)).length

  const changeTab = (next: Tab) => {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === 'setup') url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState(null, '', url)
  }

  const hero = (
    <>
      <PageHero
        navKey="salarysetup"
        title="Salary setup"
        eyebrow={
          tab === 'appraisals'
            ? 'Appraisals — a new CTC from the 1st of a month, and everyone’s pay history'
            : tab === 'pan'
              ? 'PAN status — mark each PAN Operative or Inoperative; payroll applies the higher TDS where needed'
              : "Every employee's salary in one place — type the annual CTC and the rest fills in"
        }
      />
      <div role="tablist" style={tabBar}>
        {(
          [
            ['setup', 'Salary setup'],
            ['appraisals', 'Appraisals'],
            ['pan', 'PAN status'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => changeTab(key)}
            style={{ ...tabBtn, ...(tab === key ? tabBtnOn : null) }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )

  if (tab !== 'setup') {
    return (
      <div style={{ paddingBottom: 60 }}>
        {hero}
        {tab === 'appraisals' ? <AppraisalsTab /> : <PanStatusTab />}
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: 60 }}>
      {hero}

      {error && <Banner tone="bad" onDismiss={() => setError(null)}>{error}</Banner>}
      {notice && <Banner tone="good" onDismiss={() => setNotice(null)}>{notice}</Banner>}

      <div style={hint}>
        Amounts are <b>monthly</b> except Annual CTC, Variable pay and Bonus. Typing the CTC refills every component
        from the formula; change any component and the rest adjust, as on Add employee. A row you change is ticked
        automatically. Each update applies from its <b>Effective from</b> date — earlier months are not changed.
      </div>

      {/* Bulk tools */}
      <div style={toolbar}>
        <div style={toolGroup}>
          <label style={toolLabel}>Effective from (selected)</label>
          <input type="date" value={bulkDate} onChange={(e) => setBulkDate(e.target.value)} style={{ ...control, width: 150 }} />
          <button type="button" style={smallBtn} disabled={!bulkDate || selectedIds.length === 0} onClick={applyDate}>
            Apply
          </button>
        </div>
        <div style={toolGroup}>
          <label style={toolLabel}>Change CTC by % (selected)</label>
          <input
            inputMode="decimal"
            placeholder="10"
            value={bulkPct}
            onChange={(e) => setBulkPct(e.target.value.replace(/[^\d.-]/g, ''))}
            style={{ ...control, width: 70 }}
          />
          <button
            type="button"
            style={smallBtn}
            disabled={!bulkPct || selectedIds.length === 0}
            onClick={applyRaise}
          >
            Apply
          </button>
        </div>
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={() => void save(selectedIds)}
          disabled={selectedDirty === 0 || saving.size > 0}
          style={{
            ...primaryBtn,
            background: selectedDirty > 0 ? '#0284c7' : '#cbd5e1',
            cursor: selectedDirty > 0 ? 'pointer' : 'not-allowed',
          }}
        >
          {saving.size > 0 ? 'Saving…' : `Update selected (${selectedDirty})`}
        </button>
      </div>

      {/* Filters */}
      <div style={filterBar}>
        <input
          placeholder="Search name, code or title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...control, flex: '1 1 240px', maxWidth: 340 }}
        />
        <select value={department} onChange={(e) => setDepartment(e.target.value)} style={{ ...control, width: 180 }} aria-label="Department">
          <option value="ALL">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ ...control, width: 160 }} aria-label="Category">
          <option value="ALL">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={show} onChange={(e) => setShow(e.target.value as Show)} style={{ ...control, width: 190 }} aria-label="Show">
          <option value="all">Everyone ({rows.length})</option>
          <option value="none">No salary yet ({counts.none})</option>
          <option value="placeholder">Dummy figure ({counts.placeholder})</option>
          <option value="changed">Changed, not saved ({dirtyIds.length})</option>
        </select>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          style={{ ...smallBtn, height: 36, display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          <EyeToggleIcon visible={showAll} />
          <span>{showAll ? 'Hide salaries' : 'Show salaries'}</span>
        </button>
        <span style={{ fontSize: 13, color: 'var(--muted, #64748b)', whiteSpace: 'nowrap' }}>
          Showing <b>{visible.length}</b> of {rows.length} · <b>{selectedIds.length}</b> selected
        </span>
      </div>

      {!showAll && (
        <div style={{ ...hint, marginTop: 0, borderRadius: 0, borderTop: 'none' }}>
          Salaries are hidden, so the amount columns can't be edited yet. Click <b>Show salaries</b> (or any ••••• / — in
          the table) to see and edit them. Ticking rows works either way.
        </div>
      )}

      <div style={tableWrap}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 12.5, minWidth: '100%' }}>
          <thead>
            <tr>
              <th style={{ ...th, ...stickyLeft(0), width: 36, zIndex: 3 }}>
                <input
                  type="checkbox"
                  aria-label="Select every row shown"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  disabled={selectableVisible.length === 0}
                  style={checkbox}
                />
              </th>
              <th style={{ ...th, ...stickyLeft(36), minWidth: 210, zIndex: 3, boxShadow: '1px 0 0 var(--line, #e2e8f0)' }}>Employee</th>
              <th style={th}>Effective from</th>
              <th style={thNum}>Annual CTC</th>
              <th style={thNum}>Basic</th>
              <th style={thNum}>HRA</th>
              <th style={thNum}>Special</th>
              <th style={thNum}>Gross</th>
              <th style={thNum}>Employer PF</th>
              <th style={thNum}>Gratuity</th>
              <th style={thNum}>Employee PF</th>
              <th style={thNum}>PT</th>
              <th style={thNum}>Net</th>
              <th style={thNum}>Variable / yr</th>
              <th style={thNum}>Bonus / yr</th>
              <th style={th}>Note</th>
              <th style={{ ...th, ...stickyRight, zIndex: 3 }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={17} style={emptyCell}>Loading salaries…</td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={17} style={emptyCell}>No employees match these filters.</td>
              </tr>
            ) : (
              visible.map((r) => (
                <SetupRow
                  key={r.employeeId}
                  row={r}
                  draft={draftOf(r.employeeId)}
                  dirty={dirtySet.has(r.employeeId)}
                  selected={selected.has(r.employeeId)}
                  saving={saving.has(r.employeeId)}
                  status={status[r.employeeId]}
                  self={isSelf(r.employeeId)}
                  showAll={showAll}
                  onUpdate={update}
                  onToggle={toggle}
                  onSave={saveOne}
                  onReveal={reveal}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---- one row --------------------------------------------------------------------

interface SetupRowProps {
  row: SalarySetupRow
  draft: Draft
  dirty: boolean
  selected: boolean
  saving: boolean
  status: RowStatus | undefined
  self: boolean
  showAll: boolean
  onUpdate: (id: number, fn: (d: Draft) => Draft) => void
  onToggle: (id: number) => void
  onSave: (id: number) => void
  /** Clicking a hidden amount shows salaries, so the row can be edited. */
  onReveal: () => void
}

const SetupRow = memo(function SetupRow({
  row,
  draft,
  dirty,
  selected,
  saving,
  status,
  self,
  showAll,
  onUpdate,
  onToggle,
  onSave,
  onReveal,
}: SetupRowProps) {
  const id = row.employeeId
  const c = draft.components
  const { grossM, ptM, netM } = totals(draft, row.workState)
  const problem = dirty ? draftError(draft) : null
  const locked = self || saving || !showAll
  const edit = (field: SalaryField) => (v: number) => onUpdate(id, (d) => withComponent(d, field, v, row.workState))
  const hasPay = draft.ctc > 0

  const bg = status && !status.ok ? '#fff1f2' : dirty ? '#fffbeb' : selected ? '#f0f9ff' : '#fff'

  return (
    <tr style={{ background: bg }}>
      <td style={{ ...td, ...stickyLeft(0), background: bg }}>
        <input
          type="checkbox"
          aria-label={`Select ${row.fullName}`}
          checked={selected}
          disabled={self}
          onChange={() => onToggle(id)}
          style={checkbox}
        />
      </td>
      <td style={{ ...td, ...stickyLeft(36), background: bg, minWidth: 210, boxShadow: '1px 0 0 var(--line, #e2e8f0)' }}>
        <div style={{ fontWeight: 600, color: 'var(--ink, #0f172a)' }}>{row.fullName}</div>
        <div style={subLine}>
          {row.employeeCode}
          {row.department ? ` · ${row.department}` : ''}
          {row.category ? ` · ${row.category}` : ''}
        </div>
        <RowTag row={row} self={self} />
      </td>
      <td style={td}>
        <input
          type="date"
          value={draft.effectiveFrom}
          disabled={self || saving}
          onChange={(e) => onUpdate(id, (d) => ({ ...d, effectiveFrom: e.target.value }))}
          style={{ ...control, width: 138, height: 32 }}
          aria-label={`Effective from for ${row.fullName}`}
        />
      </td>
      <td style={tdNum}>
        <Money
          value={draft.ctc}
          hidden={!showAll} onReveal={onReveal}
          disabled={locked}
          width={104}
          strong
          placeholder="Annual CTC"
          onChange={(v) => onUpdate(id, (d) => withCtc(d, v))}
          label={`Annual CTC for ${row.fullName}`}
        />
      </td>
      {row.isContractor ? (
        <>
          {/* A contractor is paid CTC ÷ 12 as one fee: no HRA, PF, gratuity or PT. */}
          <td style={tdNum}><Money value={hasPay ? c.basicM : 0} hidden={!showAll} onReveal={onReveal} disabled label="Monthly fee" /></td>
          <NotApplicable />
          <NotApplicable />
          <td style={tdNum}><Money value={hasPay ? grossM : 0} hidden={!showAll} onReveal={onReveal} disabled label="Gross" strong /></td>
          <NotApplicable />
          <NotApplicable />
          <NotApplicable />
          <NotApplicable />
          <td style={tdNum}>
            <Money value={hasPay ? netM : 0} hidden={!showAll} onReveal={onReveal} disabled label="Net before TDS" strong />
            <div style={{ ...subLine, fontSize: 10.5 }}>before 1% TDS</div>
          </td>
        </>
      ) : (
        <>
          <td style={tdNum}><Money value={hasPay ? c.basicM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('basicM')} label="Basic" /></td>
          <td style={tdNum}><Money value={hasPay ? c.hraM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('hraM')} label="HRA" /></td>
          <td style={tdNum}>
            <Money value={hasPay ? c.specialM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('specialM')} label="Special" invalid={c.specialM < 0} />
          </td>
          <td style={tdNum}><Money value={hasPay ? grossM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('grossM')} label="Gross" strong /></td>
          <td style={tdNum}><Money value={hasPay ? c.employerPfM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('employerPfM')} label="Employer PF" /></td>
          <td style={tdNum}><Money value={hasPay ? c.gratuityM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('gratuityM')} label="Gratuity" /></td>
          <td style={tdNum}><Money value={hasPay ? c.employeePfM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('employeePfM')} label="Employee PF" /></td>
          <td style={tdNum}>
            <Money
              value={c.professionalTaxM ?? null}
              placeholder={hasPay ? `${ptM} auto` : ''}
              hidden={!showAll} onReveal={onReveal}
              disabled={locked || !hasPay}
              width={74}
              onChange={edit('professionalTaxM')}
              onClear={() => onUpdate(id, withAutoPt)}
              label="Professional tax"
            />
          </td>
          <td style={tdNum}><Money value={hasPay ? netM : 0} hidden={!showAll} onReveal={onReveal} disabled={locked || !hasPay} onChange={edit('netM')} label="Net" strong /></td>
        </>
      )}
      <td style={tdNum}>
        <Money value={draft.variablePay} hidden={!showAll} onReveal={onReveal} disabled={locked} onChange={(v) => onUpdate(id, (d) => ({ ...d, variablePay: v }))} label="Variable pay" />
      </td>
      <td style={tdNum}>
        <Money value={draft.bonus} hidden={!showAll} onReveal={onReveal} disabled={locked} onChange={(v) => onUpdate(id, (d) => ({ ...d, bonus: v }))} label="Bonus" />
      </td>
      <td style={td}>
        <input
          value={draft.note}
          maxLength={255}
          disabled={self || saving}
          placeholder="e.g. Appraisal 2027"
          onChange={(e) => onUpdate(id, (d) => ({ ...d, note: e.target.value }))}
          style={{ ...control, width: 150, height: 32 }}
          aria-label={`Note for ${row.fullName}`}
        />
      </td>
      <td style={{ ...td, ...stickyRight, background: bg, minWidth: 130 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => onSave(id)}
            disabled={!dirty || Boolean(problem) || saving || self}
            title={self ? 'Another admin sets your salary.' : problem ?? undefined}
            style={{
              ...rowBtn,
              background: dirty && !problem ? '#0284c7' : '#fff',
              color: dirty && !problem ? '#fff' : 'var(--muted, #94a3b8)',
              borderColor: dirty && !problem ? '#0284c7' : 'var(--line, #cbd5e1)',
              cursor: dirty && !problem && !saving ? 'pointer' : 'not-allowed',
            }}
          >
            {saving ? 'Saving…' : 'Update'}
          </button>
          {draft.overridden && hasPay && !locked && (
            <button
              type="button"
              title="Reset components to the formula"
              aria-label="Reset components to the formula"
              onClick={() => onUpdate(id, withFormula)}
              style={{ ...rowBtn, padding: '5px 7px' }}
            >
              ↺
            </button>
          )}
        </div>
        {problem && <div style={{ ...subLine, color: '#be123c', marginTop: 4, maxWidth: 160 }}>{problem}</div>}
        {!problem && status && (
          <div style={{ ...subLine, color: status.ok ? '#15803d' : '#be123c', marginTop: 4, maxWidth: 160 }}>
            {status.ok ? '✓ Saved' : status.message}
          </div>
        )}
      </td>
    </tr>
  )
})

function RowTag({ row, self }: { row: SalarySetupRow; self: boolean }) {
  const c = row.current
  let tag: { text: string; bg: string; fg: string } | null = null
  if (self) tag = { text: 'You — another admin sets this', bg: '#f1f5f9', fg: '#475569' }
  else if (!c) tag = { text: 'No salary yet', bg: '#fee2e2', fg: '#b91c1c' }
  else if (c.isPlaceholder) tag = { text: 'Dummy figure — replace it', bg: '#fef3c7', fg: '#b45309' }
  else if (c.startsLater) tag = { text: `Saved from ${fmtDate(c.effectiveFrom)}`, bg: '#ede9fe', fg: '#6d28d9' }
  const contractor = row.isContractor ? (
    <span style={{ fontSize: 10.5, fontWeight: 600, padding: '1px 7px', borderRadius: 10, background: '#e0f2fe', color: '#0369a1' }}>
      Contractor · 1% TDS, no PF
    </span>
  ) : null
  const since = c && !c.startsLater && !c.isPlaceholder ? `On record since ${fmtDate(c.effectiveFrom)}` : null
  return (
    <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
      {contractor}
      {tag && (
        <span style={{ fontSize: 10.5, fontWeight: 600, padding: '1px 7px', borderRadius: 10, background: tag.bg, color: tag.fg }}>
          {tag.text}
        </span>
      )}
      {since && <span style={{ ...subLine, fontSize: 10.5 }}>{since}</span>}
    </div>
  )
}

/** A column that does not apply to this person (a contractor's PF, HRA…). */
function NotApplicable() {
  return (
    <td style={{ ...tdNum, color: 'var(--muted, #94a3b8)' }} title="Not applicable to contractors">
      —
    </td>
  )
}

/** A whole-rupee box. Hidden mode shows dots and cannot be edited. */
function Money({
  value,
  onChange,
  onClear,
  onReveal,
  hidden,
  disabled,
  invalid,
  strong,
  width = 88,
  placeholder,
  label,
}: {
  value: number | null
  onChange?: (v: number) => void
  onClear?: () => void
  onReveal?: () => void
  hidden: boolean
  disabled?: boolean
  invalid?: boolean
  strong?: boolean
  width?: number
  placeholder?: string
  label: string
}) {
  if (hidden) {
    // Editing needs the figures on screen; a click on the dots shows them.
    return (
      <button
        type="button"
        onClick={onReveal}
        title="Show salaries to edit"
        aria-label={`Show salaries to edit ${label}`}
        style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', color: 'var(--muted, #94a3b8)', letterSpacing: 1, font: 'inherit' }}
      >
        {value ? '•••••' : '—'}
      </button>
    )
  }
  return (
    <input
      inputMode="numeric"
      aria-label={label}
      title={value ? formatInr(value) : undefined}
      value={value === null || (value === 0 && placeholder) ? '' : String(value)}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, '')
        if (digits === '' && onClear) onClear()
        else onChange?.(Number(digits || 0))
      }}
      style={{
        ...control,
        width,
        height: 32,
        padding: '0 8px',
        textAlign: 'right',
        fontWeight: strong ? 700 : 400,
        ...(invalid ? { borderColor: '#e11d48', color: '#be123c' } : {}),
      }}
    />
  )
}

function Banner({ tone, children, onDismiss }: { tone: 'good' | 'bad'; children: React.ReactNode; onDismiss?: () => void }) {
  const palette = tone === 'good' ? { bg: '#f0fdf4', border: '#bbf7d0', fg: '#166534' } : { bg: '#fef2f2', border: '#fecaca', fg: '#991b1b' }
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      style={{
        background: palette.bg,
        border: `1px solid ${palette.border}`,
        color: palette.fg,
        padding: '10px 14px',
        borderRadius: 10,
        marginBottom: 12,
        fontSize: 13,
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <div>{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" style={{ border: 'none', background: 'none', cursor: 'pointer', color: palette.fg }}>
          ✕
        </button>
      )}
    </div>
  )
}

const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ---- styles ---------------------------------------------------------------------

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
const hint: React.CSSProperties = {
  background: '#f8fafc',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: 10,
  padding: '10px 14px',
  fontSize: 12.5,
  color: 'var(--muted, #475569)',
  marginBottom: 12,
}
const toolbar: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: 18,
  flexWrap: 'wrap',
  background: 'var(--card, #fff)',
  border: '1px solid var(--line, #e2e8f0)',
  borderRadius: 12,
  padding: '12px 16px',
  marginBottom: 12,
}
const toolGroup: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }
const toolLabel: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--muted, #64748b)', textTransform: 'uppercase', letterSpacing: 0.3 }
const filterBar: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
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
  maxHeight: 'calc(100vh - 220px)',
}
const th: React.CSSProperties = {
  padding: '10px 10px',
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
const thNum: React.CSSProperties = { ...th, textAlign: 'right' }
const td: React.CSSProperties = { padding: '8px 10px', verticalAlign: 'top', borderBottom: '1px solid var(--line, #eef2f7)' }
const tdNum: React.CSSProperties = { ...td, textAlign: 'right' }
const stickyLeft = (left: number): React.CSSProperties => ({ position: 'sticky', left, zIndex: 1 })
const stickyRight: React.CSSProperties = { position: 'sticky', right: 0, zIndex: 1, boxShadow: '-1px 0 0 var(--line, #e2e8f0)' }
const emptyCell: React.CSSProperties = { padding: 40, textAlign: 'center', color: 'var(--muted, #64748b)' }
const subLine: React.CSSProperties = { fontSize: 11, color: 'var(--muted, #64748b)' }
const smallBtn: React.CSSProperties = {
  padding: '7px 12px',
  borderRadius: 7,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
}
const rowBtn: React.CSSProperties = {
  padding: '5px 12px',
  borderRadius: 6,
  border: '1px solid var(--line, #cbd5e1)',
  background: '#fff',
  fontSize: 12,
  fontWeight: 600,
}
const primaryBtn: React.CSSProperties = {
  padding: '9px 18px',
  borderRadius: 8,
  border: 'none',
  color: '#fff',
  fontSize: 13,
  fontWeight: 700,
}
const tabBar: React.CSSProperties = { display: 'flex', gap: 6, marginBottom: 14, borderBottom: '1px solid var(--line, #e2e8f0)' }
const tabBtn: React.CSSProperties = {
  padding: '9px 16px',
  border: 'none',
  borderBottom: '2px solid transparent',
  background: 'none',
  fontSize: 13.5,
  fontWeight: 600,
  color: 'var(--muted, #64748b)',
  cursor: 'pointer',
  marginBottom: -1,
}
const tabBtnOn: React.CSSProperties = { color: '#0284c7', borderBottomColor: '#0284c7' }
