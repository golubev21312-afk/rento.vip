// Input — универсальное поле ввода
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  iconLeft?: ReactNode
  iconRight?: ReactNode
  fullWidth?: boolean
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, iconLeft, iconRight, fullWidth, style, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')

    return (
      <div style={{ width: fullWidth ? '100%' : undefined, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
        {label && (
          <label
            htmlFor={inputId}
            style={{
              fontSize: 'var(--text-xs)',
              fontWeight: 500,
              letterSpacing: '0.08em',
              textTransform: 'uppercase' as const,
              color: 'var(--color-text-muted)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}
          >
            {label}
          </label>
        )}

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          {iconLeft && (
            <span style={{
              position: 'absolute', left: 12,
              display: 'flex', alignItems: 'center',
              color: 'var(--color-text-muted)',
              pointerEvents: 'none',
            }}>
              {iconLeft}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            style={{
              width: fullWidth ? '100%' : undefined,
              padding: `var(--space-3) ${iconRight ? 'var(--space-10)' : 'var(--space-4)'}`,
              paddingLeft: iconLeft ? 'var(--space-10)' : 'var(--space-4)',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${error ? 'var(--color-error)' : 'var(--color-border)'}`,
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              fontSize: 'var(--text-base)',
              outline: 'none',
              transition: 'border-color var(--transition-fast)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
              boxSizing: 'border-box' as const,
              ...style,
            }}
            aria-invalid={!!error}
            aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
            {...props}
          />

          {iconRight && (
            <span style={{
              position: 'absolute', right: 12,
              display: 'flex', alignItems: 'center',
              color: 'var(--color-text-muted)',
            }}>
              {iconRight}
            </span>
          )}
        </div>

        {error && (
          <p id={`${inputId}-error`} style={{ fontSize: 'var(--text-xs)', color: 'var(--color-error)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {error}
          </p>
        )}
        {!error && hint && (
          <p id={`${inputId}-hint`} style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {hint}
          </p>
        )}
      </div>
    )
  }
)

Input.displayName = 'Input'
export default Input
