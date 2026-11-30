import { useState, type CSSProperties, type InputHTMLAttributes, type MouseEvent } from 'react'

export function EyeToggleIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function maskText(value: string): string {
  return value.replace(/\S/g, '•')
}

interface MaskedValueProps {
  value: string | null | undefined
  label?: string
  monospace?: boolean
  bold?: boolean
  style?: CSSProperties
  className?: string
  defaultVisible?: boolean
  visible?: boolean
  onToggle?: (nextVisible: boolean) => void
  maskLength?: number
}

/**
 * Displays a sensitive document, identity, bank, or salary value masked like a
 * password by default, with an inline eye button to toggle visibility.
 */
export function MaskedValue({
  value,
  label,
  monospace = false,
  bold = false,
  style,
  className,
  defaultVisible = false,
  visible: controlledVisible,
  onToggle,
  maskLength,
}: MaskedValueProps) {
  const [internalVisible, setInternalVisible] = useState(defaultVisible)
  const visible = controlledVisible ?? internalVisible

  if (value == null || value.trim() === '') return null

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const next = !visible
    if (controlledVisible === undefined) {
      setInternalVisible(next)
    }
    onToggle?.(next)
  }

  const actionLabel = label ? `${visible ? 'Hide' : 'Show'} ${label}` : visible ? 'Hide value' : 'Show value'
  const maskedDisplay = maskLength ? '•'.repeat(maskLength) : maskText(value)

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        verticalAlign: 'middle',
        ...style,
      }}
    >
      <span
        style={{
          fontFamily: monospace ? 'monospace' : 'inherit',
          letterSpacing: visible ? (monospace ? '0.03em' : undefined) : '0.08em',
          fontWeight: bold ? 700 : undefined,
        }}
      >
        {visible ? value : maskedDisplay}
      </span>
      <button
        type="button"
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
        }}
        aria-label={actionLabel}
        aria-pressed={visible}
        title={actionLabel}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'none',
          background: 'transparent',
          padding: 2,
          margin: 0,
          borderRadius: 5,
          cursor: 'pointer',
          color: visible ? 'var(--blue, #2563eb)' : 'var(--muted2, #667085)',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        <EyeToggleIcon visible={visible} />
      </button>
    </span>
  )
}

interface MaskedInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onToggle'> {
  label?: string
  containerStyle?: CSSProperties
  defaultVisible?: boolean
  visible?: boolean
  onToggle?: (nextVisible: boolean) => void
}

/**
 * Input control for sensitive values that hides text like a password field by
 * default and includes an inline eye toggle button.
 */
export function MaskedInput({
  label,
  containerStyle,
  style,
  defaultVisible = false,
  visible: controlledVisible,
  onToggle,
  disabled,
  autoComplete,
  ...rest
}: MaskedInputProps) {
  const [internalVisible, setInternalVisible] = useState(defaultVisible)
  const visible = controlledVisible ?? internalVisible
  const actionLabel = label ? `${visible ? 'Hide' : 'Show'} ${label}` : visible ? 'Hide value' : 'Show value'

  const handleToggle = () => {
    const next = !visible
    if (controlledVisible === undefined) {
      setInternalVisible(next)
    }
    onToggle?.(next)
  }

  return (
    <div style={{ position: 'relative', width: '100%', ...containerStyle }}>
      <input
        {...rest}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        autoComplete={autoComplete ?? 'off'}
        data-lpignore="true"
        data-1p-ignore="true"
        style={{
          ...style,
          paddingRight: 36,
        }}
      />
      <button
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        aria-label={actionLabel}
        aria-pressed={visible}
        title={actionLabel}
        style={{
          position: 'absolute',
          right: 8,
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'none',
          background: 'transparent',
          padding: 4,
          margin: 0,
          borderRadius: 6,
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: visible ? 'var(--blue, #2563eb)' : 'var(--muted2, #667085)',
          lineHeight: 1,
        }}
      >
        <EyeToggleIcon visible={visible} />
      </button>
    </div>
  )
}
