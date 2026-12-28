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
    <div className="surface-card flex items-center gap-2 rounded-xl px-3 py-2 transition-colors focus-within:border-blue-500/60">
      <Layers className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
      <label className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
        Batch
      </label>
      <select
        value={selected}
        onChange={(e) => handleChange(e.target.value)}
        disabled={saving}
        className="text-xs font-medium bg-transparent text-[var(--ink)] outline-none cursor-pointer disabled:opacity-50"
      >
        {!selected && (
          <option
            value=""
            disabled
            className="bg-[var(--surface)] text-[var(--ink)]"
          >
            Select batch
          </option>
        )}
        {availableBatches.map((b) => (
          <option
            key={b}
            value={b}
            className="bg-[var(--surface)] text-[var(--ink)]"
          >
            {b}
          </option>
        ))}
      </select>
      {saving && (
        <Loader2 className="h-3 w-3 animate-spin text-[var(--muted)] shrink-0" />
      )}
    </div>
  )
}