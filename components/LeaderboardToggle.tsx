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
          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 active:bg-emerald-100 dark:active:bg-emerald-900/60'
          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:bg-zinc-100 dark:active:bg-zinc-800'
      }`}
    >
      {saving ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : optIn ? (
        <Eye className="h-3.5 w-3.5" />
      ) : (
        <EyeOff className="h-3.5 w-3.5" />
      )}
      {optIn ? 'Visible on leaderboard' : 'Hidden from leaderboard (Join)'}
    </button>
  )
}