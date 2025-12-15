// Skeleton — shimmer-заглушка для loading-состояний

import type { CSSProperties } from 'react'

interface SkeletonProps {
  width?: string
  height?: string
  className?: string
  rounded?: boolean
  style?: CSSProperties
}

export function Skeleton({
  width = '100%',
  height = '16px',
  className = '',
  rounded = false,
  style,
}: SkeletonProps) {
  return (
    <div
      className={`skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius: rounded ? '50%' : '4px',
        ...style,
      }}
      aria-hidden="true"
    />
  )
}

export default Skeleton
