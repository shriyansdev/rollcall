'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { toggleLeaderboardOptIn } from '@/app/classes/[id]/actions'

export function LeaderboardToggle({
  classId,
  initialOptIn,
}: {
  classId: string
  initialOptIn: boolean
}) {
  const router = useRouter()
  const [optIn, setOptIn] = useState(initialOptIn)
  const [saving, setSaving] = useState(false)

  async function handleToggle() {
    const next = !optIn
    setSaving(true)
    const res = await toggleLeaderboardOptIn(classId, next)
    setSaving(false)
    if (res?.error) {
      toast.error(res.error)
      return
    }
    setOptIn(next)
    toast.success(
      next ? 'You are now visible on the leaderboard' : 'Hidden from leaderboard'
    )
    router.refresh()
  }

  return (
    <button
      type="button"
      disabled={saving}
      onClick={handleToggle}
      className={`inline-flex items-center gap-2 text-xs font-medium px-3.5 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.96] cursor-pointer disabled:opacity-60 ${
        optIn
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
          : 'surface-card text-[var(--muted)] hover:text-[var(--ink)] hover:border-blue-500/40'
      }`}
    >
      {saving ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : optIn ? (
        <Eye className="h-3.5 w-3.5" />
      ) : (
        <EyeOff className="h-3.5 w-3.5" />
      )}
      {optIn ? 'Visible on leaderboard' : 'Hidden from leaderboard'}
      {!optIn && (
        <span className="font-mono text-[10px] uppercase tracking-wider text-blue-600 dark:text-blue-400">
          · Join
        </span>
      )}
    </button>
  )
}