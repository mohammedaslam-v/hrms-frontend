import { useEffect, useState, type FormEvent } from 'react'
import { errorBox, input, overlay, panel } from './bank.styles'

/**
 * Asks for the 6-digit code emailed to the signed-in person, then runs the
 * action with it. The first code is sent as soon as the dialog opens.
 */
export function OtpDialog({
  title,
  sendCode,
  onConfirm,
  onClose,
}: {
  title: string
  sendCode: () => Promise<{ challengeId: string; sentTo: string }>
  /** Throw to show the error and let them try again. */
  onConfirm: (challengeId: string, otp: string) => Promise<void>
  onClose: () => void
}) {
  const [challenge, setChallenge] = useState<{ challengeId: string; sentTo: string } | null>(null)
  const [otp, setOtp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)

  const send = () =>
    sendCode()
      .then((c) => {
        setChallenge(c)
        setOtp('')
        setError(null)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not send the code.'))
      .finally(() => setBusy(false))

  useEffect(() => {
    void send()
    // Send once when opened; "Send a new code" sends again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!challenge) return
    if (!/^\d{6}$/.test(otp)) return setError('Enter the 6-digit code.')
    setBusy(true)
    setError(null)
    try {
      await onConfirm(challenge.challengeId, otp)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.')
      setBusy(false)
    }
  }

  return (
    <div style={{ ...overlay, zIndex: 1100 }} onClick={() => !busy && onClose()}>
      <div style={{ ...panel, maxWidth: 420 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>{title}</h3>
        {error && <div style={errorBox}>{error}</div>}
        <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
          <div style={{ fontSize: 14 }}>
            {challenge ? (
              <>
                A code was sent to <b>{challenge.sentTo}</b>.
              </>
            ) : (
              'Sending a code to your email…'
            )}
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
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void send()
              }}
            >
              Send a new code
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn" disabled={busy || !challenge} style={{ fontWeight: 700 }}>
                {busy ? 'Please wait…' : 'Confirm'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
