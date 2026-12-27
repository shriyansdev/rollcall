'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  CheckCheck,
  X,
  Ban,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  markAttendance,
  markAllPresent,
  markAllAbsent,
  toggleLectureCancelled,
  setDayCancelled,
} from '@/app/classes/[id]/attendance/actions'

export type LectureItem = {
  id: string
  subjectName: string
  subjectType: string
  startTime: string
  endTime: string
  room: string | null
  batch: string | null
  isCancelled: boolean
  myStatus: 'present' | 'absent' | null
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatTime(t: string) {
  const [hh, mm] = t.slice(0, 5).split(':').map(Number)
  const period = hh >= 12 ? 'PM' : 'AM'
  const hour12 = hh % 12 || 12
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`
}

function shiftDate(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function formatDisplayDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function AttendanceTracker({
  classId,
  selectedDate,
  isRep,
  mode = 'mark',
  lectures,
}: {
  classId: string
  selectedDate: string
  isRep: boolean
  mode?: 'mark' | 'manage'
  lectures: LectureItem[]
}) {
  const router = useRouter()
  const [localLectures, setLocalLectures] = useState<LectureItem[]>(lectures)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState<'present' | 'absent' | null>(null)

  // Keep optimistic state in sync when server data refreshes or date changes
  useEffect(() => {
    setLocalLectures(lectures)
  }, [lectures])

  const todayIST = getTodayIST()
  const isFutureDate = selectedDate > todayIST
  const isToday = selectedDate === todayIST
  const lockFuture = mode === 'mark'

  const activeLectures = localLectures.filter((l) => !l.isCancelled)
  const allMarkedPresent =
    activeLectures.length > 0 &&
    activeLectures.every((l) => l.myStatus === 'present')
  const allMarkedAbsent =
    activeLectures.length > 0 &&
    activeLectures.every((l) => l.myStatus === 'absent')
  const allCancelled =
    localLectures.length > 0 && localLectures.every((l) => l.isCancelled)

  function goToDate(dateStr: string) {
    if (lockFuture && dateStr > todayIST) return
    const base =
      mode === 'manage'
        ? `/classes/${classId}/manage`
        : `/classes/${classId}/attendance`
    router.push(`${base}?date=${dateStr}`)
  }

  async function handleMark(
    lectureId: string,
    current: 'present' | 'absent' | null,
    target: 'present' | 'absent'
  ) {
    if (isFutureDate) {
      toast.error('You cannot mark attendance for future dates.')
      return
    }
    const next = current === target ? null : target
    const snapshot = localLectures

    // Optimistic update (instant UI feedback)
    setLocalLectures((prev) =>
      prev.map((l) => (l.id === lectureId ? { ...l, myStatus: next } : l))
    )

    const res = await markAttendance(classId, lectureId, next)
    if (res?.error) {
      setLocalLectures(snapshot)
      toast.error(res.error)
      return
    }
    router.refresh()
  }

  async function handleMarkAllPresent() {
    if (isFutureDate || activeLectures.length === 0 || allMarkedPresent) return

    const snapshot = localLectures
    const targetIds = activeLectures.map((l) => l.id)

    // Optimistic update
    setMarkingAll('present')
    setLocalLectures((prev) =>
      prev.map((l) =>
        !l.isCancelled ? { ...l, myStatus: 'present' } : l
      )
    )

    const res = await markAllPresent(classId, targetIds)
    setMarkingAll(null)

    if (res?.error) {
      setLocalLectures(snapshot)
      toast.error(res.error)
      return
    }
    toast.success(`Marked ${targetIds.length} lectures present`)
    router.refresh()
  }

  async function handleMarkAllAbsent() {
    if (isFutureDate || activeLectures.length === 0 || allMarkedAbsent) return

    const snapshot = localLectures
    const targetIds = activeLectures.map((l) => l.id)

    // Optimistic update
    setMarkingAll('absent')
    setLocalLectures((prev) =>
      prev.map((l) =>
        !l.isCancelled ? { ...l, myStatus: 'absent' } : l
      )
    )

    const res = await markAllAbsent(classId, targetIds)
    setMarkingAll(null)

    if (res?.error) {
      setLocalLectures(snapshot)
      toast.error(res.error)
      return
    }
    toast.success(`Marked ${targetIds.length} lectures absent`)
    router.refresh()
  }

  async function handleCancel(lectureId: string, currentlyCancelled: boolean) {
    setBusyId(lectureId)
    const snapshot = localLectures

    // Optimistic toggle
    setLocalLectures((prev) =>
      prev.map((l) =>
        l.id === lectureId ? { ...l, isCancelled: !currentlyCancelled } : l
      )
    )

    const res = await toggleLectureCancelled(
      classId,
      lectureId,
      !currentlyCancelled
    )
    setBusyId(null)
    if (res?.error) {
      setLocalLectures(snapshot)
      toast.error(res.error)
      return
    }
    toast.success(currentlyCancelled ? 'Lecture restored' : 'Lecture cancelled')
    router.refresh()
  }

  async function handleToggleDay() {
    setBusyId('day')
    const snapshot = localLectures

    // Optimistic toggle
    setLocalLectures((prev) =>
      prev.map((l) => ({ ...l, isCancelled: !allCancelled }))
    )

    const res = await setDayCancelled(classId, selectedDate, !allCancelled)
    setBusyId(null)
    if (res?.error) {
      setLocalLectures(snapshot)
      toast.error(res.error)
      return
    }
    toast.success(
      allCancelled ? 'Full day restored' : 'Day marked as holiday'
    )
    router.refresh()
  }

  return (
    <div className="space-y-5">
      {/* Date Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
        <button
          type="button"
          onClick={() => goToDate(shiftDate(selectedDate, -1))}
          className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.95] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">
            {formatDisplayDate(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            max={lockFuture ? todayIST : undefined}
            onChange={(e) => e.target.value && goToDate(e.target.value)}
            className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 py-1 outline-none touch-manipulation cursor-pointer"
          />
        </div>

        <button
          type="button"
          disabled={lockFuture && (isToday || isFutureDate)}
          onClick={() => goToDate(shiftDate(selectedDate, 1))}
          className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.95] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Warning if someone manually opens a future ?date= URL in mark mode */}
      {lockFuture && isFutureDate && (
        <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-4 py-2.5">
          Attendance can only be marked up to today&apos;s date (
          {formatDisplayDate(todayIST)}).
        </div>
      )}

      {/* Bulk actions: Mark all absent & Mark all present (only in mark mode, non-future) */}
      {mode === 'mark' && !isFutureDate && activeLectures.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={markingAll !== null || allMarkedAbsent}
            onClick={handleMarkAllAbsent}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed disabled:active:scale-100 ${
              allMarkedAbsent
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-red-500 hover:text-red-600 dark:hover:text-red-400'
            }`}
          >
            {markingAll === 'absent' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            {allMarkedAbsent ? 'All marked absent' : 'Mark all absent'}
          </button>

          <button
            type="button"
            disabled={markingAll !== null || allMarkedPresent}
            onClick={handleMarkAllPresent}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed disabled:active:scale-100 ${
              allMarkedPresent
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-zinc-900 dark:bg-zinc-100 border-zinc-900 dark:border-zinc-100 text-white dark:text-zinc-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300'
            }`}
          >
            {markingAll === 'present' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            {allMarkedPresent ? 'All marked present' : 'Mark all present'}
          </button>
        </div>
      )}

      {/* CR-only Holiday Toggle (only in manage mode) */}
      {mode === 'manage' && isRep && localLectures.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={busyId === 'day'}
            onClick={handleToggleDay}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-amber-500 hover:text-amber-600 active:scale-[0.96] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation cursor-pointer disabled:opacity-50"
          >
            {busyId === 'day' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : allCancelled ? (
              <RotateCcw className="h-3.5 w-3.5" />
            ) : (
              <Ban className="h-3.5 w-3.5" />
            )}
            {allCancelled ? 'Restore full day' : 'Mark day as holiday'}
          </button>
        </div>
      )}

      {/* Lecture List */}
      {localLectures.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No lectures scheduled for this date.
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Use the date picker above to jump to a weekday.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {localLectures.map((lec) => {
            const isBusy = busyId === lec.id
            const markDisabled = isFutureDate || markingAll !== null
            const accentClass = lec.isCancelled
              ? 'border-l-amber-500/70'
              : lec.myStatus === 'present'
              ? 'border-l-emerald-500'
              : lec.myStatus === 'absent'
              ? 'border-l-red-500'
              : 'border-l-zinc-200 dark:border-l-zinc-700'

            return (
              <div
                key={lec.id}
                className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 border-l-4 ${accentClass} rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 transition-all ${
                  lec.isCancelled ? 'opacity-60' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className={`text-base font-semibold ${
                        lec.isCancelled ? 'line-through text-zinc-400' : ''
                      }`}
                    >
                      {lec.subjectName}
                    </h3>
                    {lec.subjectType !== 'lecture' && (
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                        {lec.subjectType}
                      </span>
                    )}
                    {lec.batch && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                        {lec.batch}
                      </span>
                    )}
                    {lec.isCancelled && (
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                        Cancelled
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTime(lec.startTime)} – {formatTime(lec.endTime)}
                    </span>
                    {lec.room && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {lec.room}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Student marking buttons (only in mark mode) */}
                  {mode === 'mark' && !lec.isCancelled && (
                    <>
                      <button
                        type="button"
                        disabled={markDisabled}
                        onClick={() =>
                          handleMark(lec.id, lec.myStatus, 'present')
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
                          lec.myStatus === 'present'
                            ? 'bg-emerald-600 border-emerald-600 text-white active:bg-emerald-700'
                            : 'border-zinc-200 dark:border-zinc-700 hover:border-emerald-500 hover:text-emerald-600 active:bg-emerald-50 dark:active:bg-emerald-950/40'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Present
                      </button>

                      <button
                        type="button"
                        disabled={markDisabled}
                        onClick={() =>
                          handleMark(lec.id, lec.myStatus, 'absent')
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
                          lec.myStatus === 'absent'
                            ? 'bg-red-600 border-red-600 text-white active:bg-red-700'
                            : 'border-zinc-200 dark:border-zinc-700 hover:border-red-500 hover:text-red-500 active:bg-red-50 dark:active:bg-red-950/40'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" />
                        Absent
                      </button>
                    </>
                  )}

                  {/* CR cancel/restore button (only in manage mode) */}
                  {mode === 'manage' && isRep && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCancel(lec.id, lec.isCancelled)}
                      title={
                        lec.isCancelled ? 'Restore lecture' : 'Cancel lecture'
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-amber-600 hover:border-amber-500 active:scale-[0.94] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : lec.isCancelled ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Ban className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}