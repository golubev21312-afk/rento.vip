// Select — стилизованный dropdown
import { forwardRef, type SelectHTMLAttributes } from 'react'
import { CaretDown } from '@phosphor-icons/react'

interface SelectOption {
  value: string | number
  label: string
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  hint?: string
  options: SelectOption[]
  placeholder?: string
  fullWidth?: boolean
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, options, placeholder, fullWidth, style, id, ...props }, ref) => {
    const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-')

    return (
      <div style={{ width: fullWidth ? '100%' : undefined, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
        {label && (
          <label
            htmlFor={selectId}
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

        <div style={{ position: 'relative' }}>
          <select
            ref={ref}
            id={selectId}
            style={{
              width: fullWidth ? '100%' : undefined,
              appearance: 'none' as const,
              WebkitAppearance: 'none' as const,
              padding: 'var(--space-3) var(--space-10) var(--space-3) var(--space-4)',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${error ? 'var(--color-error)' : 'var(--color-border)'}`,
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              fontSize: 'var(--text-base)',
              outline: 'none',
              cursor: 'pointer',
              transition: 'border-color var(--transition-fast)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
              boxSizing: 'border-box' as const,
              ...style,
            }}
            aria-invalid={!!error}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <span style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
            color: 'var(--color-text-muted)',
            display: 'flex',
          }}>
            <CaretDown size={16} />
          </span>
        </div>

        {error && (
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-error)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {error}
          </p>
        )}
        {!error && hint && (
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {hint}
          </p>
        )}
      </div>
    )
  }
)

Select.displayName = 'Select'
export default Select
