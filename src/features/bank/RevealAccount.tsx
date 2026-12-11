import { useState, type CSSProperties } from 'react'
import { EyeToggleIcon } from '../../shared/ui/MaskedField'
import { bankApi } from './bank.api'

/**
 * `XXXX 1234` with an eye button. The full number is fetched from the server
 * only when asked for, and that request is logged; it is never in the page
 * data to begin with.
 */
export function RevealAccount({
  employeeId,
  masked,
  style,
}: {
  employeeId: number
  masked: string | null
  style?: CSSProperties
}) {
  const [full, setFull] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!masked) return null

  const toggle = async () => {
    if (full) {
      setFull(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await bankApi.reveal(employeeId)
      setFull(res.accountNo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not show the number.')
    } finally {
      setLoading(false)
    }
  }

  const label = full ? 'Hide account number' : 'Show full account number (this is logged)'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, ...style }}>
      <span style={{ fontFamily: 'monospace', letterSpacing: '0.03em' }}>{full ?? masked}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          void toggle()
        }}
        disabled={loading}
        aria-label={label}
        aria-pressed={Boolean(full)}
        title={label}
        style={{
          display: 'inline-flex',
          border: 'none',
          background: 'transparent',
          padding: 2,
          cursor: loading ? 'wait' : 'pointer',
          color: full ? 'var(--blue, #2563eb)' : 'var(--muted2, #667085)',
        }}
      >
        <EyeToggleIcon visible={Boolean(full)} />
      </button>
      {error && <span style={{ color: '#b91c1c', fontSize: 11 }}>{error}</span>}
    </span>
  )
}
