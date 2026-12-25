import { useState } from 'react'
import type { BankRequestView } from './bank.types'
import { input, last4, when } from './bank.styles'

const STATUS: Record<BankRequestView['status'], { text: string; bg: string; fg: string }> = {
  pending: { text: 'Waiting for approval', bg: '#fffbeb', fg: '#92400e' },
  approved: { text: 'Approved: account changed', bg: '#f0fdf4', fg: '#166534' },
  rejected: { text: 'Rejected', bg: '#fef2f2', fg: '#b91c1c' },
  cancelled: { text: 'Withdrawn', bg: '#f1f5f9', fg: '#475569' },
}

/**
 * One bank change request: old → new (last four digits only), who asked, the
 * approvals so far, and the buttons the viewer may use. Approve asks for an
 * emailed code (handled by the parent); Reject asks for a written reason here.
 */
export function RequestCard({
  r,
  showEmployee,
  busy,
  onApprove,
  onReject,
  onCancel,
}: {
  r: BankRequestView
  showEmployee?: boolean
  busy?: boolean
  onApprove?: () => void
  onReject?: (reason: string) => void
  onCancel?: () => void
}) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const s = STATUS[r.status]
  const approvalsLeft = Math.max(0, r.approvalsNeeded - r.approvals.length)
  const canReject = Boolean(onReject) && r.canReject

  return (
    <div style={{ border: `1px solid ${s.fg}33`, background: s.bg, borderRadius: 10, padding: 12, fontSize: 13, display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <b style={{ color: s.fg }}>{s.text}</b>
        <span style={{ color: 'var(--muted, #64748b)' }}>
          {r.source === 'employee' ? 'Asked by the employee' : 'Entered by an admin'} · needs {r.approvalsNeeded}{' '}
          approval{r.approvalsNeeded > 1 ? 's' : ''}
        </span>
      </div>
      {showEmployee && (
        <div>
          <b>{r.employeeName}</b> ({r.employeeCode}){r.department ? ` · ${r.department}` : ''}
        </div>
      )}
      <div>
        {r.oldBankName ?? 'No bank'} {last4(r.oldLast4)} {r.oldIfsc ? `(${r.oldIfsc})` : ''} →{' '}
        <b>
          {r.newBankName} {last4(r.newLast4)} ({r.newIfsc})
        </b>
      </div>
      <div style={{ color: 'var(--muted, #64748b)' }}>
        Requested by {r.requestedByName ?? 'unknown'} on {when(r.requestedAt)}
        {r.approvals.map((a, i) => (
          <div key={i}>
            Approval {i + 1}: {a.name ?? 'an admin'} on {when(a.at)}
          </div>
        ))}
        {r.status === 'pending' && approvalsLeft > 0 && (
          <div>
            Waiting for {approvalsLeft} more approval{approvalsLeft > 1 ? 's' : ''}. The account changes only after that.
          </div>
        )}
        {r.status === 'rejected' && (
          <div style={{ color: '#b91c1c' }}>
            Rejected by {r.rejectedByName ?? 'an admin'} on {when(r.rejectedAt)}
            {r.rejectReason ? `: “${r.rejectReason}”` : ''}
          </div>
        )}
      </div>

      {r.status === 'pending' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {onApprove && r.canApprove && (
            <button type="button" className="btn" disabled={busy} style={{ fontWeight: 700 }} onClick={onApprove}>
              {approvalsLeft > 1 ? 'Give first approval' : 'Approve'}
            </button>
          )}
          {canReject && !rejecting && (
            <button type="button" className="btn" disabled={busy} onClick={() => setRejecting(true)}>
              Reject
            </button>
          )}
          {onCancel && r.canCancel && (
            <button type="button" className="btn" disabled={busy} onClick={onCancel}>
              Withdraw request
            </button>
          )}
          {!r.canApprove && r.approveBlockedReason && (
            <span style={{ color: 'var(--muted, #64748b)' }}>{r.approveBlockedReason}</span>
          )}
        </div>
      )}

      {rejecting && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (reason.trim().length >= 3) onReject?.(reason.trim())
          }}
          style={{ display: 'grid', gap: 6 }}
        >
          <input
            style={input}
            placeholder="Why is this rejected? (the employee will see this)"
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn" disabled={busy} onClick={() => setRejecting(false)}>
              Back
            </button>
            <button type="submit" className="btn" disabled={busy || reason.trim().length < 3} style={{ fontWeight: 700 }}>
              Reject request
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
