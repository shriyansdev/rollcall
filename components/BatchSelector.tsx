'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Layers } from 'lucide-react'
import { updateMyBatch } from '@/app/classes/[id]/actions'

export function BatchSelector({
  classId,
  currentBatch,
  availableBatches,
}: {
  classId: string
  currentBatch: string | null
  availableBatches: string[]
}) {
  const router = useRouter()

  // Match existing DB value case-insensitively to an option
  const matched =
    availableBatches.find(
      (b) => b.toLowerCase() === (currentBatch || '').trim().toLowerCase()
    ) || ''

  const [selected, setSelected] = useState(matched)
  const [saving, setSaving] = useState(false)

  if (availableBatches.length === 0) return null

  async function handleChange(value: string) {
    if (!value) return
    setSelected(value)
    setSaving(true)
    const res = await updateMyBatch(classId, value)
    setSaving(false)
    if (res?.error) {
      alert(`Could not save batch: ${res.error}`)
      return
    }
    router.refresh()
  }

  return (
    <div className="flex items-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2">
      <Layers className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
      <label className="text-xs text-zinc-500 dark:text-zinc-400">My batch:</label>
      <select
        value={selected}
        onChange={(e) => handleChange(e.target.value)}
        disabled={saving}
        className="text-xs font-medium bg-transparent text-zinc-900 dark:text-zinc-100 outline-none cursor-pointer"
      >
        {!selected && (
          <option value="" disabled className="bg-white dark:bg-zinc-900">
            Select batch
          </option>
        )}
        {availableBatches.map((b) => (
          <option key={b} value={b} className="bg-white dark:bg-zinc-900">
            {b}
          </option>
        ))}
      </select>
      {saving && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
    </div>
  )
}