import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { bankApi } from './bank.api'
import { overlay, panel } from './bank.styles'

const SEEN_KEY = 'bank-requests-popup-seen'

/**
 * For admins: once per browser session, a pop-up when bank account changes are
 * waiting for their approval. "Review now" opens the Bank account changes page.
 */
export function BankRequestsPopup() {
  const navigate = useNavigate()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY)) return
    let alive = true
    bankApi
      .awaitingMe()
      .then((r) => alive && setCount(r.count))
      .catch(() => {
        /* a pop-up is a nicety; never block the page */
      })
    return () => {
      alive = false
    }
  }, [])

  if (count === 0) return null
  const close = () => {
    sessionStorage.setItem(SEEN_KEY, '1')
    setCount(0)
  }

  return (
    <div style={overlay} onClick={close}>
      <div style={{ ...panel, maxWidth: 420, textAlign: 'center' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Bank account changes waiting">
        <div style={{ fontSize: 36 }}>🏦</div>
        <h3 style={{ margin: '6px 0 8px', fontSize: 17 }}>
          {count} bank account change{count > 1 ? 's' : ''} waiting for your approval
        </h3>
        <p style={{ fontSize: 14, color: 'var(--muted, #64748b)', margin: '0 0 16px' }}>
          Salary keeps going to the old account until the change is approved.
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn" onClick={close}>
            Later
          </button>
          <button
            type="button"
            className="btn"
            style={{ fontWeight: 700, background: '#0284c7', color: '#fff', borderColor: '#0284c7' }}
            onClick={() => {
              close()
              navigate('/bank-requests')
            }}
          >
            Review now
          </button>
        </div>
      </div>
    </div>
  )
}
