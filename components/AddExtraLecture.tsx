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
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 active:scale-[0.96] transition-all touch-manipulation cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        Add extra lecture
      </button>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Add one-off extra lecture</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Applies only to the selected date and will not repeat next week.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">Subject</span>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs outline-none focus:border-zinc-500"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.short_name || sub.name} ({sub.type})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">Date</span>
          <input
            type="date"
            value={lectureDate}
            onChange={(e) => setLectureDate(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-zinc-500"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Start</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-2.5 py-2 text-xs outline-none focus:border-zinc-500"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">End</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-2.5 py-2 text-xs outline-none focus:border-zinc-500"
            />
          </label>
        </div>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">Room (optional)</span>
          <input
            type="text"
            placeholder="e.g. 304"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-zinc-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">Batch (optional)</span>
          <input
            type="text"
            placeholder="e.g. 1 or Batch 1 (blank for all)"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-zinc-500"
          />
        </label>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-medium px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save extra lecture
        </button>
      </div>
    </form>
  )
}