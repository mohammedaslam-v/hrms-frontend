import { useEffect, useState, type FormEvent } from 'react'
import { bankApi } from './bank.api'
import type { MyBankView } from './bank.types'
import { ACCOUNT, IFSC, errorBox, input, label, okBox, overlay, panel, row } from './bank.styles'
import { OtpDialog } from './OtpDialog'
import { RequestCard } from './RequestCard'

/**
 * An employee asks for their salary to go to a new account. Nothing changes
 * until an admin approves; requests are closed on the 1st to the 6th of every
 * month. The employee confirms with a code sent to their work email.
 */
export function MyBankChangeModal({ onClose, onChanged }: { onClose: () => void; onChanged?: () => void }) {
  const [view, setView] = useState<MyBankView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const [bankName, setBankName] = useState('')
  const [accountNo, setAccountNo] = useState('')
  const [confirmNo, setConfirmNo] = useState('')
  const [ifsc, setIfsc] = useState('')

  useEffect(() => {
    let alive = true
    bankApi
      .mine()
      .then((v) => alive && setView(v))
      .catch((err) => alive && setError(err instanceof Error ? err.message : 'Could not load your bank details.'))
    return () => {
      alive = false
    }
  }, [])

  const pending = view?.request?.status === 'pending' ? view.request : null

  const submitForm = (e: FormEvent) => {
    e.preventDefault()
    const acc = accountNo.replace(/\s+/g, '')
    const code = ifsc.trim().toUpperCase()
    if (bankName.trim().length < 2) return setError('Enter the bank name.')
    if (!ACCOUNT.test(acc)) return setError('Account number must be 6 to 20 digits.')
    if (acc !== confirmNo.replace(/\s+/g, '')) return setError('The two account numbers do not match.')
    if (!IFSC.test(code)) return setError('IFSC must look like ABCD0123456 (11 characters, fifth is 0).')
    setError(null)
    setConfirming(true)
  }

  const withdraw = async () => {
    if (!pending) return
    setBusy(true)
    setError(null)
    try {
      setView(await bankApi.cancelMine(pending.requestId))
      setNotice('Your request was withdrawn. Your salary stays in your current account.')
      onChanged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not withdraw the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={overlay} onClick={() => !busy && !confirming && onClose()}>
      <div style={panel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Bank Account Change">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>🏦 Bank Account Change</h3>
          <button type="button" className="btn" onClick={onClose} disabled={busy} aria-label="Close">
            ✕
          </button>
        </div>

        {error && <div style={errorBox}>{error}</div>}
        {notice && <div style={okBox}>{notice}</div>}
        {!view && !error && <div style={{ fontSize: 14 }}>Loading…</div>}

        {view && (
          <>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted, #64748b)', marginBottom: 4 }}>
              CURRENT SALARY ACCOUNT
            </div>
            <div style={row}>
              <span>Bank</span>
              <b>{view.bankName ?? 'Not on file'}</b>
            </div>
            <div style={row}>
              <span>Account</span>
              <b style={{ fontFamily: 'monospace' }}>{view.accountNoMasked ?? 'Not on file'}</b>
            </div>
            <div style={row}>
              <span>IFSC</span>
              <b style={{ fontFamily: 'monospace' }}>{view.ifscCode ?? '—'}</b>
            </div>

            {view.request && (
              <div style={{ marginTop: 12 }}>
                <RequestCard r={view.request} busy={busy} onCancel={() => void withdraw()} />
              </div>
            )}

            {!pending && !editing && (
              <div style={{ marginTop: 14 }}>
                {view.lockedReason ? (
                  <div style={{ fontSize: 13, background: '#f1f5f9', padding: 10, borderRadius: 8 }}>🔒 {view.lockedReason}</div>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    style={{ fontWeight: 700 }}
                    onClick={() => {
                      setNotice(null)
                      setError(null)
                      setEditing(true)
                    }}
                  >
                    Request a new bank account
                  </button>
                )}
              </div>
            )}

            {editing && !pending && (
              <form onSubmit={submitForm} style={{ display: 'grid', gap: 10, marginTop: 14 }}>
                <div style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: 8, borderRadius: 8 }}>
                  Your salary keeps going to your current account until an admin approves this. You will need a code from your
                  work email. Please make sure the account is in your own name.
                </div>
                <div>
                  <label style={label} htmlFor="my-bank-name">Bank name</label>
                  <input id="my-bank-name" style={input} value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div>
                  <label style={label} htmlFor="my-bank-acc">New account number</label>
                  <input id="my-bank-acc" style={input} inputMode="numeric" autoComplete="off" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />
                </div>
                <div>
                  <label style={label} htmlFor="my-bank-acc2">Type the account number again</label>
                  <input
                    id="my-bank-acc2"
                    style={input}
                    inputMode="numeric"
                    autoComplete="off"
                    value={confirmNo}
                    onChange={(e) => setConfirmNo(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                  />
                </div>
                <div>
                  <label style={label} htmlFor="my-bank-ifsc">IFSC</label>
                  <input id="my-bank-ifsc" style={{ ...input, textTransform: 'uppercase' }} value={ifsc} onChange={(e) => setIfsc(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn" onClick={() => { setError(null); setEditing(false) }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn" style={{ fontWeight: 700 }}>
                    Continue: email me a code
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {confirming && (
          <OtpDialog
            title="Confirm your bank account change"
            sendCode={bankApi.requestMyOtp}
            onClose={() => setConfirming(false)}
            onConfirm={async (challengeId, otp) => {
              const next = await bankApi.submitMine({
                bankName: bankName.trim(),
                accountNo: accountNo.replace(/\s+/g, ''),
                ifscCode: ifsc.trim().toUpperCase(),
                challengeId,
                otp,
              })
              setView(next)
              setConfirming(false)
              setEditing(false)
              setAccountNo('')
              setConfirmNo('')
              setNotice('Request sent. An admin will review it; you will get an email when it is approved or rejected.')
              onChanged?.()
            }}
          />
        )}
      </div>
    </div>
  )
}
