import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHero } from '../../shared/ui/PageHero'
import { Pagination, usePage } from '../../shared/ui/Pagination'
import { EyeToggleIcon, MaskedValue } from '../../shared/ui/MaskedField'
import { WORK_MODE_CLASS } from '../profile'
import { teamApi } from './team.api'
import type { DirectoryMember, DirectoryView } from './team.types'
import { LocationsModal } from './LocationsModal'
import { fmtDateShortYear } from '../../shared/lib/date'
import { initials } from '../../shared/lib/format'
import { DEPT_COLOR } from '../../shared/lib/departments'
import { CATEGORY_BADGE_STYLE, EMPLOYEE_CATEGORIES } from '../../shared/lib/categories'

/** Today's date in IST as YYYY-MM-DD, the calendar every HRMS date is kept in. */
const istToday = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

/**
 * Exited means the recorded leaving date is today or earlier — the same rule
 * the server's roster, the dashboard headcount and the active-employees
 * report use, so every page shows one number. Someone serving notice with a
 * later date is still here and still counted.
 */
const hasExited = (member: DirectoryMember, today: string): boolean =>
  Boolean(member.dateOfLeaving) && member.dateOfLeaving!.slice(0, 10) <= today

/** A CSV cell: quoted when it holds a comma, quote or line break. */
const csvCell = (v: string | number | null | undefined): string => {
  const s = v == null ? '' : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * The directory as a CSV: exactly the rows the filters leave on screen, every
 * page of them, not just the page being looked at. CTC only when the server
 * sent it, so a manager's file has no pay column at all.
 */
function downloadDirectoryCsv(members: DirectoryMember[], canSeePay: boolean): void {
  const header = [
    'Emp code', 'Name', 'Title', 'Department', 'Category', 'Manager', 'Work mode', 'Type',
    'Shift start', 'Shift end', 'Weekly off', 'Joined', 'Left',
    ...(canSeePay ? ['CTC'] : []),
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const m of members) {
    lines.push(
      [
        m.employeeCode,
        m.fullName,
        m.designation,
        m.department,
        m.category ?? '',
        m.managerName,
        m.workMode,
        m.employmentType ?? 'Employee',
        m.shiftStart,
        m.shiftEnd,
        m.weeklyOff.join(' + '),
        m.dateOfJoining,
        m.dateOfLeaving,
        ...(canSeePay ? [m.ctc ?? ''] : []),
      ]
        .map(csvCell)
        .join(','),
    )
  }
  // A BOM so Excel reads names in other scripts correctly.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `team_directory_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/** Department colours from the design. Unset falls back to neutral, not random. */

/**
 * ₹11.0L, ₹1.25Cr — the way pay is spoken about here. A raw ₹1,100,000 is
 * accurate and nobody reads it at a glance in a table of 450 rows.
 */
const lakh = (n: number): string => {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)}Cr`
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)}L`
  return `₹${n.toLocaleString('en-IN')}`
}

/**
 * Admin-only: the Edit button that opens the Locations popup. Clicks here must
 * not open the person's page, so they stop at the cell.
 */
function LocationsCell({
  member,
  onEdit,
}: {
  member: DirectoryMember
  onEdit: (member: DirectoryMember) => void
}) {
  return (
    <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="btn sm"
        onClick={() => onEdit(member)}
        aria-label={`Edit check-in locations for ${member.fullName}`}
        style={{
          background: 'var(--blue-soft)',
          color: 'var(--blue)',
          border: '1px solid #c7d8fb',
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        📍 Edit
      </button>
    </td>
  )
}

function Row({
  member,
  today,
  canSeePay,
  showAllCtc,
  canManageLocations,
  onEditLocations,
  onOpen,
}: {
  member: DirectoryMember
  today: string
  canSeePay: boolean
  showAllCtc: boolean
  canManageLocations: boolean
  onEditLocations: (member: DirectoryMember) => void
  onOpen: (id: number) => void
}) {
  const colour = member.departmentColor || (member.department && DEPT_COLOR[member.department]) || 'var(--muted2)'
  const hasLeft = hasExited(member, today)

  return (
    // Reachable by keyboard as well as by mouse: a row that only responds to a
    // click is invisible to anyone tabbing through, and this is the only way to
    // reach a colleague's page.
    <tr
      className="row"
      tabIndex={0}
      role="link"
      aria-label={`Open ${member.fullName}'s page`}
      onClick={() => onOpen(member.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(member.id)
        }
      }}
    >
      <td>
        <div className="stack">
          <span>EMP</span>
          <b>{member.employeeCode}</b>
        </div>
      </td>
      <td>
        <span className="avatar sm" style={{ background: colour }}>
          {initials(member.fullName)}
        </span>
        {member.fullName}
        {hasLeft && (
          <span className="chip c-abs" style={{ marginLeft: 6 }}>
            Exited
          </span>
        )}
      </td>
      <td>{member.designation ?? '—'}</td>
      <td className="hide-md">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
          {member.department ? (
            <span className="dept">
              <span className="dot" style={{ background: colour }} />
              {member.department}
            </span>
          ) : (
            <span>—</span>
          )}
          {member.category && (
            <span
              style={{
                ...(CATEGORY_BADGE_STYLE[member.category] ?? {}),
                fontSize: 10.5,
                fontWeight: 600,
                padding: '1px 7px',
                borderRadius: 99,
                border: '1px solid',
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
              }}
            >
              {member.category}
            </span>
          )}
        </div>
      </td>
      <td className="hide-sm">{member.managerName ?? '—'}</td>
      <td className="hide-sm">
        <span className={`chip ${WORK_MODE_CLASS[member.workMode]}`}>{member.workMode}</span>
      </td>
      <td className="hide-lg">
        {member.shiftStart}–{member.shiftEnd}
      </td>
      <td className="hide-lg">{member.weeklyOff.length ? member.weeklyOff.join(' + ') : '—'}</td>
      <td className="hide-md">{fmtDateShortYear(member.dateOfJoining)}</td>
      {canSeePay && (
        <td className="num-col">
          {member.ctc == null ? (
            <span style={{ color: 'var(--muted2)' }}>—</span>
          ) : (
            <MaskedValue
              key={`${member.id}-${showAllCtc}`}
              value={lakh(member.ctc)}
              label={`CTC for ${member.fullName}`}
              defaultVisible={showAllCtc}
            />
          )}
        </td>
      )}
      {canManageLocations && (
        <LocationsCell member={member} onEdit={onEditLocations} />
      )}
    </tr>
  )
}

/**
 * Team directory.
 *
 * The list of people you are responsible for — the company for an admin, your
 * reporting tree for a manager. The pay column is drawn only when the server
 * says so; for a manager the figures were never sent.
 */
type StatusFilter = '' | 'active' | 'exited'

export function TeamDirectoryPage() {
  const navigate = useNavigate()
  const [view, setView] = useState<DirectoryView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('')
  const [category, setCategory] = useState('')
  const [mode, setMode] = useState('')
  const [empType, setEmpType] = useState('')
  const [status, setStatus] = useState<StatusFilter>('active')
  const [showAllCtc, setShowAllCtc] = useState(false)
  // Admin: whose locations the popup is editing, if any.
  const [editingLocations, setEditingLocations] = useState<DirectoryMember | null>(null)
  // Fixed for the life of the page: the Active filter and the Exited chips
  // must agree with each other, and with the server's roster, on what "today" is.
  const today = useMemo(() => istToday(), [])


  const load = useCallback(async () => {
    try {
      // People who have left are fetched too, and hidden by the Status filter
      // below. One request, and switching to Exited is instant rather than a
      // round trip — the alternative is a reload every time the filter moves.
      setView(await teamApi.getDirectory(true))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the directory.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  // Built from the people actually visible, so a filter is never offered that
  // would return nothing.
  const departments = useMemo(
    () => [...new Set((view?.members ?? []).map((m) => m.department).filter(Boolean))].sort(),
    [view],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (view?.members ?? []).filter((m) => {
      const matchesText =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        (m.designation ?? '').toLowerCase().includes(q) ||
        m.employeeCode.toLowerCase().includes(q)

      const hasLeft = hasExited(m, today)

      return (
        matchesText &&
        (!dept || m.department === dept) &&
        (!category ||
          (category === '__unassigned__' ? !m.category : m.category === category)) &&
        (!mode || m.workMode === mode) &&
        (!empType || (m.employmentType ?? 'Employee') === empType) &&
        (!status || (status === 'active' ? !hasLeft : hasLeft))
      )
    })
  }, [view, query, dept, category, mode, empType, status, today])

  const page = usePage(filtered)

  // 'active' is the default, so having it set is not "filtered".
  const isFiltered =
    query.trim() !== '' ||
    dept !== '' ||
    category !== '' ||
    mode !== '' ||
    empType !== '' ||
    status !== 'active'

  const clearFilters = () => {
    setQuery('')
    setDept('')
    setCategory('')
    setMode('')
    setEmpType('')
    setStatus('active')
  }

  if (loading) return <div className="boot">Loading the directory…</div>

  if (!view) {
    return (
      <div className="page">
        <PageHero navKey="team" />
        <div className="notice bad" role="alert">
          {error ?? 'Could not load the directory.'}
        </div>
      </div>
    )
  }

  const { members, canSeePay, scope } = view
  const canManageLocations = Boolean(view.canManageLocations)
  const columns = 9 + (canSeePay ? 1 : 0) + (canManageLocations ? 1 : 0)

  return (
    <div className="page">
      <PageHero
        navKey="team"
        eyebrow={
          // Compare what is on screen with what exists, rather than asking
          // whether a filter is set: the default Active filter already hides
          // anyone who has left, and a header that says 450 above 449 rows is
          // wrong however defensible the reason.
          filtered.length !== members.length
            ? `${filtered.length} of ${members.length} shown`
            : scope === 'company'
              ? `${members.length} people across the company`
              : `${members.length} in your team`
        }
      >
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => downloadDirectoryCsv(filtered, canSeePay)}
          disabled={filtered.length === 0}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Download CSV</span>
        </button>
      </PageHero>

      <div className="filters">
        <div className="f">
          <label htmlFor="teamSearch">Search</label>
          <input
            id="teamSearch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, title or code…"
          />
        </div>
        <div className="f">
          <label htmlFor="teamDept">Department</label>
          <select id="teamDept" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d as string}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="f">
          <label htmlFor="teamCategory">Category</label>
          <select id="teamCategory" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {EMPLOYEE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__unassigned__">Unassigned</option>
          </select>
        </div>
        <div className="f">
          <label htmlFor="teamMode">Work mode</label>
          <select id="teamMode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="">All modes</option>
            <option value="WFO">WFO</option>
            <option value="WFH">WFH</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>
        <div className="f">
          <label htmlFor="teamType">Type</label>
          <select id="teamType" value={empType} onChange={(e) => setEmpType(e.target.value)}>
            <option value="">All types</option>
            <option value="Employee">Employee</option>
            <option value="Probation">Probation</option>
            <option value="Contractor">Contractor</option>
          </select>
        </div>
        <div className="f">
          <label htmlFor="teamStatus">Status</label>
          <select
            id="teamStatus"
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
          >
            <option value="active">Active</option>
            <option value="exited">Exited</option>
            <option value="">All</option>
          </select>
        </div>
        <button className="btn ghost" onClick={clearFilters} disabled={!isFiltered}>
          Clear all
        </button>
      </div>

      <div className="card">
        <div className="scroll">
          <table className="table-narrows">
            <thead>
              <tr>
                <th>Code</th>
                <th>Member</th>
                <th>Title</th>
                <th className="hide-md">Department / Category</th>
                <th className="hide-sm">Manager</th>
                <th className="hide-sm">Mode</th>
                <th className="hide-lg">Shift</th>
                <th className="hide-lg">Weekly off</th>
                <th className="hide-md">Joined</th>
                {canSeePay && (
                  <th className="num-col">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
                      <span>CTC</span>
                      <button
                        type="button"
                        onClick={() => setShowAllCtc((v) => !v)}
                        aria-label={showAllCtc ? 'Hide all CTC values' : 'Show all CTC values'}
                        title={showAllCtc ? 'Hide all CTC values' : 'Show all CTC values'}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: 'none',
                          background: 'transparent',
                          padding: 2,
                          cursor: 'pointer',
                          color: showAllCtc ? 'var(--blue)' : 'var(--muted2)',
                        }}
                      >
                        <EyeToggleIcon visible={showAllCtc} />
                      </button>
                    </span>
                  </th>
                )}
                {canManageLocations && <th>Locations</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={columns}>
                    {/* Two different situations, and they need different words:
                        an empty team is not the same as a filter that matched
                        nothing, and telling someone to clear their filters when
                        they have none is worse than saying nothing. */}
                    {members.length === 0 ? (
                      <div className="empty">
                        <b>Nobody reports to you yet</b>
                        Once your reporting line is set up in HRMS, your team appears here.
                      </div>
                    ) : (
                      <div className="empty">
                        <b>No one matches those filters</b>
                        Try clearing the search or filters.
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                page.items.map((member) => (
                  <Row
                    member={member}
                    today={today}
                    canSeePay={canSeePay}
                    showAllCtc={showAllCtc}
                    canManageLocations={canManageLocations}
                    onEditLocations={setEditingLocations}
                    onOpen={(id) => navigate(`/me/${id}`)}
                    key={member.id}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} unit="people" />
      </div>

      {editingLocations && (
        <LocationsModal
          employeeId={editingLocations.id}
          employeeName={editingLocations.fullName}
          onClose={() => setEditingLocations(null)}
        />
      )}
    </div>
  )
}
