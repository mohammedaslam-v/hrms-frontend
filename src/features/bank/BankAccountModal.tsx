import { useEffect, useState, type FormEvent } from 'react'
import { bankApi } from './bank.api'
import type { BankAccountView, BankChangeState, BankRequestView } from './bank.types'
import { ACCOUNT, IFSC, errorBox, input, label, last4, okBox, overlay, panel, row, when } from './bank.styles'
import { OtpDialog } from './OtpDialog'
import { RequestCard } from './RequestCard'
import { RevealAccount } from './RevealAccount'

type Step =
  | { kind: 'view' }
  | { kind: 'form' }
  | { kind: 'otp'; action: 'change' | 'approve'; challengeId: string; sentTo: string }

function ChangeLine({ c }: { c: BankChangeState }) {
  return (
    <div style={{ fontSize: 12, padding: '6px 0', borderTop: '1px solid var(--border, #e2e8f0)' }}>
      <b>{when(c.changedAt)}</b> by {c.changedByName ?? 'unknown'}: {last4(c.oldLast4)} → {last4(c.newLast4)}
      <div style={{ color: 'var(--muted, #64748b)' }}>
        {c.approvedAt
          ? `Approved by ${c.approvedByName ?? 'an admin'} on ${when(c.approvedAt)}`
          : c.onHold
            ? `Waiting: payable after ${when(c.holdUntil)}`
            : `Payable since ${when(c.holdUntil)}`}
      </div>
    </div>
  )
}

/**
 * Admin popup for one employee's salary account: see it (masked, logged
 * reveal), its change history, and any request waiting for approval. A new
 * account entered here becomes a request two other admins must approve; a
 * bank-name spelling fix is saved at once. Every step needs the admin's code.
 */
export function BankAccountModal({
  employeeId,
  onClose,
  onChanged,
}: {
  employeeId: number
  onClose: () => void
  /** Called after a change or approval so the page can reload its rows. */
  onChanged: () => void
}) {
  const [view, setView] = useState<BankAccountView | null>(null)
  const [step, setStep] = useState<Step>({ kind: 'view' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [bankName, setBankName] = useState('')
  const [accountNo, setAccountNo] = useState('')
  const [confirmNo, setConfirmNo] = useState('')
  const [ifsc, setIfsc] = useState('')
  const [otp, setOtp] = useState('')
  const [approvingRequest, setApprovingRequest] = useState<BankRequestView | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let alive = true
    bankApi
      .get(employeeId)
      .then((v) => {
        if (!alive) return
        setView(v)
        setBankName(v.bankName ?? '')
        setIfsc(v.ifscCode ?? '')
      })
      .catch((err) => alive && setError(err instanceof Error ? err.message : 'Could not load bank details.'))
    return () => {
      alive = false
    }
  }, [employeeId, reload])

  const requestAction = async (work: () => Promise<BankRequestView>, message: string) => {
    setBusy(true)
    setError(null)
    try {
      await work()
      setNotice(message)
      setReload((n) => n + 1)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.')
    } finally {
      setBusy(false)
    }
  }

  const sendCode = async (action: 'change' | 'approve') => {
    setBusy(true)
    setError(null)
    try {
      const res = await bankApi.requestOtp()
      setOtp('')
      setStep({ kind: 'otp', action, challengeId: res.challengeId, sentTo: res.sentTo })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the code.')
    } finally {
      setBusy(false)
    }
  }

  const submitForm = (e: FormEvent) => {
    e.preventDefault()
    const acc = accountNo.replace(/\s+/g, '')
    const code = ifsc.trim().toUpperCase()
    if (bankName.trim().length < 2) return setError('Enter the bank name.')
    if (!ACCOUNT.test(acc)) return setError('Account number must be 6 to 20 digits.')
    if (acc !== confirmNo.replace(/\s+/g, '')) return setError('The two account numbers do not match.')
    if (!IFSC.test(code)) return setError('IFSC must look like ABCD0123456 (11 characters, fifth is 0).')
    void sendCode('change')
  }

  const confirmOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (step.kind !== 'otp') return
    if (!/^\d{6}$/.test(otp)) return setError('Enter the 6-digit code.')
    setBusy(true)
    setError(null)
    try {
      const next =
        step.action === 'change'
          ? await bankApi.change(employeeId, {
              bankName: bankName.trim(),
              accountNo: accountNo.replace(/\s+/g, ''),
              ifscCode: ifsc.trim().toUpperCase(),
              challengeId: step.challengeId,
              otp,
            })
          : await bankApi.approve(employeeId, step.challengeId, otp)
      setView(next)
      setAccountNo('')
      setConfirmNo('')
      setStep({ kind: 'view' })
      setNotice(
        step.action === 'approve'
          ? 'Approved. The new account can be paid now.'
          : next.pendingRequest
            ? 'Sent for approval. Two other admins must approve it before the account changes. The employee and HR were emailed.'
            : 'Saved.',
      )
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.')
    } finally {
      setBusy(false)
    }
  }

  const latest = view?.latestChange ?? null
  const pending = view?.pendingRequest ?? null

  return (
    <div style={overlay} onClick={() => !busy && onClose()}>
      <div style={panel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Bank account">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>
            🏦 Bank Account Change{view ? `: ${view.fullName} (${view.employeeCode})` : ''}
          </h3>
          <button type="button" className="btn" onClick={onClose} disabled={busy} aria-label="Close">
            ✕
          </button>
        </div>

        {error && (
          <div className="notice" style={errorBox}>
            {error}
          </div>
        )}
        {notice && (
          <div className="notice" style={okBox}>
            {notice}
          </div>
        )}

        {!view && !error && <div style={{ fontSize: 14 }}>Loading…</div>}

        {view && step.kind !== 'otp' && (
          <>
            <div style={row}>
              <span>Bank</span>
              <b>{view.bankName ?? 'Not on file'}</b>
            </div>
            <div style={row}>
              <span>Account</span>
              {view.accountNoMasked ? <RevealAccount employeeId={employeeId} masked={view.accountNoMasked} /> : <b>Not on file</b>}
            </div>
            <div style={row}>
              <span>IFSC</span>
              <b style={{ fontFamily: 'monospace' }}>{view.ifscCode ?? '—'}</b>
            </div>

            {latest?.onHold && (
              <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 8, padding: 10, margin: '12px 0', fontSize: 13 }}>
                <b>Changed on {when(latest.changedAt)}</b> by {latest.changedByName ?? 'unknown'} ({last4(latest.oldLast4)} →{' '}
                {last4(latest.newLast4)}). No payment to this account until <b>{when(latest.holdUntil)}</b>.
                {latest.canApprove ? (
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn" disabled={busy} onClick={() => void sendCode('approve')}>
                      I checked with the employee: approve now
                    </button>
                  </div>
                ) : (
                  <div style={{ marginTop: 6, color: 'var(--muted, #64748b)' }}>
                    Another admin (not the one who made the change) can approve it sooner.
                  </div>
                )}
              </div>
            )}

            {pending && (
              <div style={{ margin: '12px 0' }}>
                <RequestCard
                  r={pending}
                  busy={busy}
                  onApprove={() => setApprovingRequest(pending)}
                  onReject={(reason) =>
                    void requestAction(() => bankApi.rejectRequest(pending.requestId, reason), 'Rejected. The employee was emailed the reason.')
                  }
                  onCancel={() => void requestAction(() => bankApi.cancelRequest(pending.requestId), 'Request withdrawn.')}
                />
              </div>
            )}

            {step.kind === 'view' && !pending && (
              <div style={{ margin: '14px 0' }}>
                <button type="button" className="btn" onClick={() => { setNotice(null); setError(null); setStep({ kind: 'form' }) }}>
                  Bank Account Change
                </button>
              </div>
            )}

            {step.kind === 'form' && (
              <form onSubmit={submitForm} style={{ display: 'grid', gap: 10, margin: '14px 0' }}>
                <div style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: 8, borderRadius: 8 }}>
                  A new account is sent for approval: two other admins must approve it before salary goes there. The
                  employee and HR are emailed. You will need a code from your email.
                </div>
                <div>
                  <label style={label} htmlFor="bank-name">Bank name</label>
                  <input id="bank-name" style={input} value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div>
                  <label style={label} htmlFor="bank-acc">New account number</label>
                  <input id="bank-acc" style={input} inputMode="numeric" autoComplete="off" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />
                </div>
                <div>
                  <label style={label} htmlFor="bank-acc2">Type the account number again</label>
                  <input
                    id="bank-acc2"
                    style={input}
                    inputMode="numeric"
                    autoComplete="off"
                    value={confirmNo}
                    onChange={(e) => setConfirmNo(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                  />
                </div>
                <div>
                  <label style={label} htmlFor="bank-ifsc">IFSC</label>
                  <input id="bank-ifsc" style={{ ...input, textTransform: 'uppercase' }} value={ifsc} onChange={(e) => setIfsc(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn" disabled={busy} onClick={() => { setError(null); setStep({ kind: 'view' }) }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn" disabled={busy} style={{ fontWeight: 700 }}>
                    {busy ? 'Sending…' : 'Continue: email me a code'}
                  </button>
                </div>
              </form>
            )}

            {view.history.length > 0 && (
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>Change history ({view.history.length})</summary>
                {view.history.map((c) => (
                  <ChangeLine key={c.changeId} c={c} />
                ))}
              </details>
            )}
          </>
        )}

        {step.kind === 'otp' && (
          <form onSubmit={confirmOtp} style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 14 }}>
              {step.action === 'change' ? 'Confirm the new bank account.' : 'Confirm you approve the new bank account.'} A
              code was sent to <b>{step.sentTo}</b>.
            </div>
            <input
              style={{ ...input, fontSize: 20, letterSpacing: '0.4em', textAlign: 'center' }}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              aria-label="6-digit code"
              autoFocus
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
              <button type="button" className="btn" disabled={busy} onClick={() => void sendCode(step.action)}>
                Send a new code
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => { setError(null); setStep({ kind: step.action === 'change' ? 'form' : 'view' }) }}
                >
                  Back
                </button>
                <button type="submit" className="btn" disabled={busy} style={{ fontWeight: 700 }}>
                  {busy ? 'Checking…' : 'Confirm'}
                </button>
              </div>
            </div>
          </form>
        )}
        {approvingRequest && (
          <OtpDialog
            title="Approve this bank account change"
            sendCode={bankApi.requestOtp}
            onClose={() => setApprovingRequest(null)}
            onConfirm={async (challengeId, otp) => {
              const v = await bankApi.approveRequest(approvingRequest.requestId, challengeId, otp)
              setApprovingRequest(null)
              setNotice(
                v.status === 'approved'
                  ? `Approved. The salary account is now XXXX ${v.newLast4}.`
                  : 'First approval saved. One more admin needs to approve it.',
              )
              setReload((n) => n + 1)
              onChanged()
            }}
          />
        )}
      </div>
    </div>
  )
}
