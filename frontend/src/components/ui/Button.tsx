// Button — универсальная кнопка (primary / secondary / ghost / icon)

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline'
type Size    = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  fullWidth?: boolean
}

const variantClass: Record<Variant, string> = {
  primary:   'btn btn--primary',
  secondary: 'btn btn--outline',
  outline:   'btn btn--outline',
  ghost:     'btn btn--ghost',
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      iconRight,
      fullWidth = false,
      children,
      disabled,
      style,
      className = '',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading

    return (
      <button
        ref={ref}
        className={`${variantClass[variant]} ${className}`}
        disabled={isDisabled}
        style={{
          ...(fullWidth ? { width: '100%', justifyContent: 'center' } : {}),
          ...style,
        }}
        {...props}
      >
        {loading ? (
          <span
            style={{
              width: 16,
              height: 16,
              border: '2px solid currentColor',
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              flexShrink: 0,
            }}
          />
        ) : icon ? (
          <span style={{ display: 'flex', flexShrink: 0 }}>{icon}</span>
        ) : null}
        {children}
        {iconRight && !loading && (
          <span style={{ display: 'flex', flexShrink: 0 }}>{iconRight}</span>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'
export default Button
