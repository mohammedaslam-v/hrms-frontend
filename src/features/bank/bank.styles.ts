import type { CSSProperties } from 'react'

/** Shared look for the bank dialogs. */
export const overlay: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.65)',
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
}
export const panel: CSSProperties = {
  background: 'var(--card, #fff)',
  borderRadius: 14,
  width: '100%',
  maxWidth: 520,
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: 22,
  boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
}
export const label: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4, color: 'var(--muted, #475569)' }
export const input: CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid var(--border, #cbd5e1)',
  borderRadius: 8,
  fontSize: 14,
  boxSizing: 'border-box',
}
export const row: CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0', fontSize: 14 }
export const errorBox: CSSProperties = { background: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8, marginBottom: 10, fontSize: 13 }
export const okBox: CSSProperties = { background: '#f0fdf4', color: '#166534', padding: 10, borderRadius: 8, marginBottom: 10, fontSize: 13 }

export const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/
export const ACCOUNT = /^\d{6,20}$/
export const when = (s: string | null | undefined) => (s ? s.slice(0, 16).replace('T', ' ') : '')
export const last4 = (v: string | null) => (v ? `XXXX ${v}` : 'none')
