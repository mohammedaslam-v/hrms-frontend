import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHero } from '../../shared/ui/PageHero'
import { bankApi } from './bank.api'
import type { BankRequestView } from './bank.types'
import { errorBox, input, okBox } from './bank.styles'
import { OtpDialog } from './OtpDialog'
import { RequestCard } from './RequestCard'

/**
 * Admin: every bank account change request in one place. A request from the
 * employee needs one admin; one an admin entered needs two other admins.
 * Approve asks for the admin's emailed code; reject asks for a reason.
 */
export function BankRequestsPage() {
  const [show, setShow] = useState<'pending' | 'all'>('pending')
  const [rows, setRows] = useState<BankRequestView[] | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [approving, setApproving] = useState<BankRequestView | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let alive = true
    bankApi
      .requests(show)
      .then((r) => {
        if (!alive) return
        setRows(r)
        setError(null)
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : 'Could not load requests.'))
    return () => {
      alive = false
    }
  }, [show, reload])

  const refresh = useCallback(() => setReload((n) => n + 1), [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (rows ?? []).filter((r) => !q || `${r.employeeName} ${r.employeeCode} ${r.department ?? ''}`.toLowerCase().includes(q))
  }, [rows, search])

  const waitingForMe = (rows ?? []).filter((r) => r.canApprove).length

  const act = async (r: BankRequestView, work: () => Promise<BankRequestView>, done: (v: BankRequestView) => string) => {
    setBusyId(r.requestId)
    setError(null)
    setNotice(null)
    try {
      const v = await work()
      setNotice(done(v))
      refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div style={{ paddingBottom: 60 }}>
      <PageHero
        navKey="bankrequests"
        title="Bank account changes"
        eyebrow="Employee requests need one admin's approval. Changes entered by an admin need two other admins."
      />
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          {(['pending', 'all'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="btn"
              onClick={() => setShow(k)}
              style={show === k ? { background: '#0284c7', color: '#fff', borderColor: '#0284c7' } : undefined}
            >
              {k === 'pending' ? 'Waiting for approval' : 'All requests'}
            </button>
          ))}
          <input
            placeholder="Search name, code, department…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...input, width: 240 }}
          />
          <div style={{ flex: 1 }} />
          {rows && <span style={{ fontSize: 13, color: 'var(--muted, #64748b)' }}>{waitingForMe} waiting for you</span>}
        </div>

        {error && <div style={errorBox}>{error}</div>}
        {notice && <div style={okBox}>{notice}</div>}
        {!rows && !error && <div style={{ fontSize: 14 }}>Loading…</div>}
        {rows && filtered.length === 0 && (
          <div style={{ padding: 30, textAlign: 'center', color: 'var(--muted, #64748b)' }}>
            {show === 'pending' ? 'No bank account changes are waiting.' : 'No requests yet.'}
          </div>
        )}

        <div style={{ display: 'grid', gap: 10 }}>
          {filtered.map((r) => (
            <RequestCard
              key={r.requestId}
              r={r}
              showEmployee
              busy={busyId === r.requestId}
              onApprove={() => setApproving(r)}
              onReject={(reason) =>
                void act(r, () => bankApi.rejectRequest(r.requestId, reason), () => `Rejected. ${r.employeeName} was emailed the reason.`)
              }
              onCancel={() => void act(r, () => bankApi.cancelRequest(r.requestId), () => 'Request withdrawn.')}
            />
          ))}
        </div>
      </div>

      {approving && (
        <OtpDialog
          title={`Approve bank change for ${approving.employeeName}`}
          sendCode={bankApi.requestOtp}
          onClose={() => setApproving(null)}
          onConfirm={async (challengeId, otp) => {
            const v = await bankApi.approveRequest(approving.requestId, challengeId, otp)
            setApproving(null)
            setNotice(
              v.status === 'approved'
                ? `Approved. ${v.employeeName}'s salary account is now XXXX ${v.newLast4}.`
                : 'First approval saved. One more admin needs to approve it.',
            )
            refresh()
          }}
        />
      )}
    </div>
  )
}
