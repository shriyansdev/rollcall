'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Flag, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { submitChangeRequest } from '@/app/classes/[id]/attendance/actions'
import type { LectureItem } from '@/components/AttendanceTracker'

type SubjectOption = {
  id: string
  name: string
  short_name: string | null
  type: string
}

function formatTime(t: string) {
  const [hh, mm] = t.slice(0, 5).split(':').map(Number)
  const period = hh >= 12 ? 'PM' : 'AM'
  const hour12 = hh % 12 || 12
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`
}

export function SuggestChangeButton({
  classId,
  selectedDate,
  lectures,
  subjects,
}: {
  classId: string
  selectedDate: string
  lectures: LectureItem[]
  subjects: SubjectOption[]
}) {
  const router = useRouter()
  const activeLectures = lectures.filter((l) => !l.isCancelled)

  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'cancel' | 'extra'>(
    activeLectures.length > 0 ? 'cancel' : 'extra'
  )
  const [submitting, setSubmitting] = useState(false)

  const [lectureId, setLectureId] = useState(activeLectures[0]?.id || '')
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '')
  const [extraDate, setExtraDate] = useState(selectedDate)
  const [startTime, setStartTime] = useState('14:00')
  const [endTime, setEndTime] = useState('15:00')
  const [room, setRoom] = useState('')
  const [batch, setBatch] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  function handleOpen() {
    setExtraDate(selectedDate)
    if (
      activeLectures.length > 0 &&
      !activeLectures.some((l) => l.id === lectureId)
    ) {
      setLectureId(activeLectures[0].id)
    }
    setTab(activeLectures.length > 0 ? 'cancel' : 'extra')
    setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)

    const res =
      tab === 'cancel'
        ? await submitChangeRequest(classId, {
            type: 'cancel',
            lectureId,
            lectureDate: selectedDate,
            note,
          })
        : await submitChangeRequest(classId, {
            type: 'extra',
            subjectId,
            lectureDate: extraDate,
            startTime,
            endTime,
            room,
            batch,
            note,
          })

    setSubmitting(false)

    if (res?.error) {
      toast.error(res.error)
      return
    }

    toast.success('Request sent to your CR for approval')
    setNote('')
    setRoom('')
    setBatch('')
    setOpen(false)
    router.refresh()
  }

  const modal =
    open && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-6 bg-black/50 backdrop-blur-[2px] overscroll-none touch-none"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="surface-card touch-auto w-full sm:max-w-md max-h-[85dvh] sm:max-h-[calc(100dvh-3rem)] flex flex-col overflow-hidden bg-[var(--canvas)] text-[var(--ink)] border border-[var(--line)] rounded-t-2xl sm:rounded-2xl shadow-2xl"
            >
              <div className="shrink-0 px-5 pt-5 pb-3.5 space-y-3 border-b border-[var(--line)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.02em]">
                      Suggest a change
                    </h2>
                    <p className="text-xs text-[var(--muted)]">
                      Sent to your CR for approval before updating the timetable.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 touch-manipulation cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => setTab('cancel')}
                    className={`py-2 text-xs font-medium rounded-lg transition-all touch-manipulation cursor-pointer ${
                      tab === 'cancel'
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    Cancel lecture
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('extra')}
                    className={`py-2 text-xs font-medium rounded-lg transition-all touch-manipulation cursor-pointer ${
                      tab === 'extra'
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    Extra lecture
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3.5"
              >
                {tab === 'cancel' ? (
                  activeLectures.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-4 text-center">
                      No active lectures scheduled on this date to cancel.
                    </p>
                  ) : (
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                        Lecture ({selectedDate})
                      </span>
                      <select
                        value={lectureId}
                        onChange={(e) => setLectureId(e.target.value)}
                        required
                        className="w-full rounded-xl border border-[var(--line)] bg-[var(--canvas)] px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                      >
                        {activeLectures.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.subjectName} · {formatTime(l.startTime)}
                            {l.batch ? ` (${l.batch})` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                ) : (
                  <>
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                        Subject
                      </span>
                      <select
                        value={subjectId}
                        onChange={(e) => setSubjectId(e.target.value)}
                        required
                        className="w-full rounded-xl border border-[var(--line)] bg-[var(--canvas)] px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.short_name || s.name} ({s.type})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                        Date
                      </span>
                      <input
                        type="date"
                        value={extraDate}
                        onChange={(e) => setExtraDate(e.target.value)}
                        required
                        className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                          Start
                        </span>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          required
                          className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                          End
                        </span>
                        <input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          required
                          className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                          Room (optional)
                        </span>
                        <input
                          type="text"
                          value={room}
                          onChange={(e) => setRoom(e.target.value)}
                          placeholder="e.g. 520"
                          className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                          Batch (optional)
                        </span>
                        <input
                          type="text"
                          value={batch}
                          onChange={(e) => setBatch(e.target.value)}
                          placeholder="e.g. Batch 2"
                          className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                        />
                      </label>
                    </div>
                  </>
                )}

                {(tab === 'extra' || activeLectures.length > 0) && (
                  <>
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted)]">
                        Note (optional)
                      </span>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Prof posted on WhatsApp group"
                        className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 text-base sm:text-sm text-[var(--ink)] outline-none focus:border-blue-500/60"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all touch-manipulation cursor-pointer disabled:opacity-50"
                    >
                      {submitting && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Send for CR approval
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Suggest a change"
        title="Suggest a change"
        className="h-8 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer whitespace-nowrap"
      >
        <Flag className="h-3.5 w-3.5 shrink-0" />
        <span>Suggest change</span>
      </button>
      {modal}
    </>
  )
}