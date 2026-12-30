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
    weekday: 'short',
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
  semesterStartDate = null,
}: {
  classId: string
  selectedDate: string
  isRep: boolean
  mode?: 'mark' | 'manage'
  lectures: LectureItem[]
  semesterStartDate?: string | null
}) {
  const router = useRouter()
  const [localLectures, setLocalLectures] = useState<LectureItem[]>(lectures)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState<'present' | 'absent' | null>(null)

  useEffect(() => {
    setLocalLectures(lectures)
  }, [lectures])

  const todayIST = getTodayIST()
  const isFutureDate = selectedDate > todayIST
  const isToday = selectedDate === todayIST
  const lockFuture = mode === 'mark'
  const isBeforeSemesterStart =
    Boolean(semesterStartDate) && selectedDate < semesterStartDate!
  const isLockedDate = isFutureDate || (lockFuture && isBeforeSemesterStart)
  const prevDate = shiftDate(selectedDate, -1)
  const isPrevBeforeStart =
    lockFuture && Boolean(semesterStartDate) && prevDate < semesterStartDate!

  const activeLectures = localLectures.filter((l) => !l.isCancelled)
  const allMarkedPresent =
    activeLectures.length > 0 &&
    activeLectures.every((l) => l.myStatus === 'present')
  const allMarkedAbsent =
    activeLectures.length > 0 &&
    activeLectures.every((l) => l.myStatus === 'absent')
  const allCancelled =
    localLectures.length > 0 && localLectures.every((l) => l.isCancelled)

  const presentCount = activeLectures.filter((l) => l.myStatus === 'present').length
  const absentCount = activeLectures.filter((l) => l.myStatus === 'absent').length

  function goToDate(dateStr: string) {
    if (lockFuture && dateStr > todayIST) return
    if (lockFuture && semesterStartDate && dateStr < semesterStartDate) return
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
    if (lockFuture && isBeforeSemesterStart) {
      toast.error(
        `Attendance is locked before ${formatDisplayDate(semesterStartDate!)}.`
      )
      return
    }
    const next = current === target ? null : target
    const snapshot = localLectures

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
    if (isLockedDate || activeLectures.length === 0 || allMarkedPresent) return

    const snapshot = localLectures
    const targetIds = activeLectures.map((l) => l.id)

    setMarkingAll('present')
    setLocalLectures((prev) =>
      prev.map((l) => (!l.isCancelled ? { ...l, myStatus: 'present' } : l))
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
    if (isLockedDate || activeLectures.length === 0 || allMarkedAbsent) return

    const snapshot = localLectures
    const targetIds = activeLectures.map((l) => l.id)

    setMarkingAll('absent')
    setLocalLectures((prev) =>
      prev.map((l) => (!l.isCancelled ? { ...l, myStatus: 'absent' } : l))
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
    toast.success(allCancelled ? 'Full day restored' : 'Day marked as holiday')
    router.refresh()
  }

  return (
    <div className="space-y-4">
      {/* Slim Command Bar: Date Navigation + Counters + Bulk/Holiday Actions */}
      <div className="surface-card rounded-2xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              disabled={isPrevBeforeStart}
              onClick={() => goToDate(prevDate)}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[var(--line)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.95] transition-all touch-manipulation cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>

            <span className="text-sm font-medium tracking-[-0.01em] tabular whitespace-nowrap px-1">
              {formatDisplayDate(selectedDate)}
            </span>

            <button
              type="button"
              disabled={lockFuture && (isToday || isFutureDate)}
              onClick={() => goToDate(shiftDate(selectedDate, 1))}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[var(--line)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.95] transition-all touch-manipulation cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            type="date"
            value={selectedDate}
            min={lockFuture && semesterStartDate ? semesterStartDate : undefined}
            max={lockFuture ? todayIST : undefined}
            onChange={(e) => e.target.value && goToDate(e.target.value)}
            className="w-full sm:w-auto text-xs font-mono rounded-lg border border-[var(--line)] bg-transparent px-2.5 py-1.5 text-[var(--muted)] outline-none touch-manipulation cursor-pointer"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
          {mode === 'mark' && activeLectures.length > 0 && (
            <span className="inline-flex items-center justify-between sm:justify-start gap-2 text-[11px] font-mono text-[var(--muted)] px-1 sm:mr-1 tabular">
              <span className="sm:hidden uppercase tracking-[0.1em]">Status</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {presentCount}P
                </span>
                <span>/</span>
                <span className="text-red-500 dark:text-red-400">
                  {absentCount}A
                </span>
                <span>/</span>
                <span>{activeLectures.length} total</span>
              </span>
            </span>
          )}

          {mode === 'mark' && !isLockedDate && activeLectures.length > 0 && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={markingAll !== null || allMarkedAbsent}
                onClick={handleMarkAllAbsent}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                  allMarkedAbsent
                    ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
                    : 'border-[var(--line)] text-[var(--muted)] hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-400'
                }`}
              >
                {markingAll === 'absent' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                {allMarkedAbsent ? 'All absent' : 'Mark all absent'}
              </button>

              <button
                type="button"
                disabled={markingAll !== null || allMarkedPresent}
                onClick={handleMarkAllPresent}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                  allMarkedPresent
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-zinc-950 dark:bg-white border-transparent text-white dark:text-zinc-950 hover:bg-emerald-500/15 hover:border-emerald-500/60 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                {markingAll === 'present' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                {allMarkedPresent ? 'All present' : 'Mark all present'}
              </button>
            </div>
          )}

          {mode === 'manage' && isRep && localLectures.length > 0 && (
            <button
              type="button"
              disabled={busyId === 'day'}
              onClick={handleToggleDay}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-[var(--line)] text-[var(--muted)] hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-400 active:scale-[0.96] transition-all touch-manipulation cursor-pointer disabled:opacity-50 whitespace-nowrap"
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
          )}
        </div>
      </div>

      {lockFuture && isFutureDate && (
        <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-2.5">
          Attendance can only be marked up to today&apos;s date (
          {formatDisplayDate(todayIST)}).
        </div>
      )}

      {lockFuture && !isFutureDate && isBeforeSemesterStart && (
        <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-2.5">
          Attendance is locked before {formatDisplayDate(semesterStartDate!)}.
        </div>
      )}

      {/* Ledger Rows */}
      {localLectures.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center">
          <p className="text-sm font-medium">
            No lectures scheduled for this date.
          </p>
          <p className="text-xs text-[var(--muted)] mt-1">
            Use the date controls above to jump to another weekday.
          </p>
        </div>
      ) : (
        <div className="surface-card rounded-2xl divide-y divide-[var(--line)] overflow-hidden">
          {localLectures.map((lec) => {
            const isBusy = busyId === lec.id
            const markDisabled = isLockedDate || markingAll !== null

            const railColor = lec.isCancelled
              ? 'bg-amber-500/70'
              : lec.myStatus === 'present'
                ? 'bg-emerald-500'
                : lec.myStatus === 'absent'
                  ? 'bg-red-500'
                  : 'bg-transparent'

            return (
              <div
                key={lec.id}
                className={`relative px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  lec.isCancelled
                    ? 'opacity-55'
                    : 'hover:bg-black/[0.015] dark:hover:bg-white/[0.02]'
                }`}
              >
                {/* Left status rail */}
                <span
                  className={`absolute inset-y-0 left-0 w-[3px] ${railColor} transition-colors`}
                />

                <div className="flex items-baseline sm:items-center gap-4 min-w-0">
                  <div className="w-24 shrink-0 font-mono text-xs text-[var(--muted)] tabular">
                    <div>{formatTime(lec.startTime)}</div>
                    <div className="text-[10px] opacity-70">
                      {formatTime(lec.endTime)}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`text-base font-semibold tracking-[-0.02em] ${
                          lec.isCancelled
                            ? 'line-through text-[var(--muted)]'
                            : ''
                        }`}
                      >
                        {lec.subjectName}
                      </h3>
                      {lec.isCancelled && (
                        <span className="font-mono text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          · Cancelled
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-0.5 text-[11px] font-mono text-[var(--muted)] flex-wrap">
                      {lec.subjectType !== 'lecture' && (
                        <span className="uppercase">{lec.subjectType}</span>
                      )}
                      {lec.batch && (
                        <>
                          {lec.subjectType !== 'lecture' && <span>·</span>}
                          <span>{lec.batch}</span>
                        </>
                      )}
                      {lec.room && (
                        <>
                          {(lec.subjectType !== 'lecture' || lec.batch) && (
                            <span>·</span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {lec.room}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {mode === 'mark' && !lec.isCancelled && (
                    <>
                      <button
                        type="button"
                        disabled={markDisabled}
                        onClick={() =>
                          handleMark(lec.id, lec.myStatus, 'present')
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          lec.myStatus === 'present'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-[var(--line)] text-[var(--muted)] hover:border-emerald-500/60 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10'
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
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          lec.myStatus === 'absent'
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'border-[var(--line)] text-[var(--muted)] hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" />
                        Absent
                      </button>
                    </>
                  )}

                  {mode === 'manage' && isRep && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCancel(lec.id, lec.isCancelled)}
                      title={
                        lec.isCancelled ? 'Restore lecture' : 'Cancel lecture'
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-2 rounded-xl border border-[var(--line)] text-[var(--muted)] hover:text-amber-600 hover:border-amber-500/60 active:scale-[0.94] transition-all touch-manipulation cursor-pointer disabled:opacity-50"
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