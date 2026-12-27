'use client'

import { useEffect, useState } from 'react'

export function ProgressRing({
  percentage,
  size = 112,
  strokeWidth = 9,
  showLabel = true,
}: {
  percentage: number
  size?: number
  strokeWidth?: number
  showLabel?: boolean
}) {
  const [animatedPct, setAnimatedPct] = useState(0)
  const clamped = Math.max(0, Math.min(100, percentage))

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setAnimatedPct(clamped)
    })
    return () => cancelAnimationFrame(id)
  }, [clamped])

  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (animatedPct / 100) * circumference

  const strokeColor =
    clamped >= 75
      ? 'stroke-emerald-500'
      : clamped >= 70
      ? 'stroke-amber-500'
      : 'stroke-red-500'

  const textColor =
    clamped >= 75
      ? 'text-emerald-600 dark:text-emerald-400'
      : clamped >= 70
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-red-500 dark:text-red-400'

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-zinc-100 dark:stroke-zinc-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className={`${strokeColor} transition-[stroke-dashoffset] duration-700 ease-out`}
        />
      </svg>
      {showLabel && (
        <span
          className={`absolute font-semibold tracking-tight ${
            size >= 96 ? 'text-xl' : size >= 56 ? 'text-xs' : 'text-[10px]'
          } ${textColor}`}
        >
          {Math.round(clamped)}%
        </span>
      )}
    </div>
  )
}