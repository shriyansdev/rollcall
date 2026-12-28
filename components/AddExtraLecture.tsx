'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addExtraLecture } from '@/app/classes/[id]/attendance/actions'

type SubjectOption = {
  id: string
  name: string
  short_name: string | null
  type: string
}

function normalizeBatch(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  if (/^\d+$/.test(trimmed)) return `Batch ${trimmed}`
  const match = /^batch\s*(\d+)$/i.exec(trimmed)
  if (match) return `Batch ${match[1]}`
  return trimmed
}

export function AddExtraLecture({
  classId,
  selectedDate,
  subjects,
}: {
  classId: string
  selectedDate: string
  subjects: SubjectOption[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '')
  const [lectureDate, setLectureDate] = useState(selectedDate)
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('11:00')
  const [room, setRoom] = useState('')
  const [batch, setBatch] = useState('')

  useEffect(() => {
    setLectureDate(selectedDate)
  }, [selectedDate])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!subjectId) {
      toast.error('Please select a subject.')
      return
    }
    if (startTime >= endTime) {
      toast.error('End time must be after start time.')
      return
    }

    setLoading(true)
    const res = await addExtraLecture(classId, {
      subjectId,
      lectureDate,
      startTime,
      endTime,
      room: room.trim() || null,
      batch: normalizeBatch(batch),
    })
    setLoading(false)

    if (res?.error) {
      toast.error(res.error)
      return
    }

    toast.success('Extra lecture added for this day only')
    setRoom('')
    setBatch('')
    setOpen(false)
    router.refresh()
  }

  if (subjects.length === 0) return null

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="surface-card inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl text-[var(--muted)] hover:text-[var(--ink)] hover:border-blue-500/40 active:scale-[0.96] transition-all touch-manipulation cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        Add extra lecture
      </button>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-6 space-y-5 w-full"
    >
      <span className="absolute inset-x-0 top-0 h-[2px] bg-blue-500/70" />

      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mb-1">
            One-off override
          </p>
          <h3 className="text-base font-semibold tracking-[-0.02em]">
            Add extra lecture
          </h3>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            Stays only on the selected date and will not repeat next week.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close extra lecture form"
          className="p-1.5 rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="space-y-1.5 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
            Subject
          </span>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            required
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs outline-none focus:border-blue-500/60 transition-colors"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.short_name || sub.name} ({sub.type})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
            Date
          </span>
          <input
            type="date"
            value={lectureDate}
            onChange={(e) => setLectureDate(e.target.value)}
            required
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-xs font-mono tabular outline-none focus:border-blue-500/60 transition-colors"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1.5 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
              Start
            </span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
              className="w-full rounded-xl border border-[var(--line)] bg-transparent px-2.5 py-2.5 text-xs font-mono tabular outline-none focus:border-blue-500/60 transition-colors"
            />
          </label>
          <label className="space-y-1.5 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
              End
            </span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              className="w-full rounded-xl border border-[var(--line)] bg-transparent px-2.5 py-2.5 text-xs font-mono tabular outline-none focus:border-blue-500/60 transition-colors"
            />
          </label>
        </div>

        <label className="space-y-1.5 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
            Room (optional)
          </span>
          <input
            type="text"
            placeholder="e.g. 304"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-xs outline-none focus:border-blue-500/60 transition-colors"
          />
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
            Batch (optional)
          </span>
          <input
            type="text"
            placeholder="e.g. 1 or Batch 1 (blank for all)"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-xs outline-none focus:border-blue-500/60 transition-colors"
          />
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-medium px-3.5 py-2 rounded-xl border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save extra lecture
        </button>
      </div>
    </form>
  )
}