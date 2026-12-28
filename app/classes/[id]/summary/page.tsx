import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  CalendarCheck,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { ProgressRing } from '@/components/ProgressRing'
import { calculateGroupedAttendance } from '@/utils/attendance'

const TARGET = 75

function getBunkInfo(present: number, total: number, target = TARGET) {
  if (total === 0) return { label: 'No classes marked yet', ok: true }
  const pct = (present / total) * 100
  if (pct >= target) {
    const canMiss = Math.floor((present * 100) / target - total)
    return {
      label:
        canMiss > 0
          ? `Safe to miss ${canMiss} more ${canMiss === 1 ? 'class' : 'classes'}`
          : 'On the border — attend next class',
      ok: true,
    }
  } else {
    const need = Math.ceil((target * total - 100 * present) / (100 - target))
    return {
      label: `Attend next ${need} ${need === 1 ? 'class' : 'classes'} to hit ${target}%`,
      ok: false,
    }
  }
}

export default async function AttendanceSummaryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: classId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 1. Verify membership & batch
  const { data: membership } = await supabase
    .from('class_members')
    .select('role, batch, classes ( id, name )')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership) redirect('/dashboard')

  const cls = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes
  if (!cls) redirect('/dashboard')

  // 2. Fetch non-cancelled lectures for this class
  const { data: lecturesData } = await supabase
    .from('lectures')
    .select('id, batch, is_cancelled, subjects ( name, short_name, type )')
    .eq('class_id', classId)
    .eq('is_cancelled', false)

  const myLectures = (lecturesData || []).filter((l) => {
    if (!membership.batch || !l.batch) return true
    return l.batch.trim().toLowerCase() === membership.batch.trim().toLowerCase()
  })

  const lectureIds = myLectures.map((l) => l.id)
  const lectureToSubjectName = new Map<string, string>()

  for (const l of myLectures as any[]) {
    const sub = Array.isArray(l.subjects) ? l.subjects[0] : l.subjects
    if (sub) {
      lectureToSubjectName.set(l.id, sub.short_name || sub.name)
    }
  }

  // 3. Fetch this student's attendance rows
  const attRows =
    lectureIds.length > 0
      ? (
          await supabase
            .from('attendance')
            .select('lecture_id, status')
            .eq('user_id', user.id)
            .in('lecture_id', lectureIds)
        ).data || []
      : []

  const entries = attRows
    .map((r) => {
      const subjectName = lectureToSubjectName.get(r.lecture_id)
      if (!subjectName) return null
      return {
        subjectName,
        status: r.status as 'present' | 'absent',
      }
    })
    .filter((e): e is NonNullable<typeof e> => Boolean(e))

  const {
    subjects: subjectStats,
    overallPct,
    totalPresent,
    totalAbsent,
    overallTotal,
  } = calculateGroupedAttendance(entries)

  const overallOk = overallPct >= TARGET

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link
            href={`/classes/${classId}`}
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] active:scale-[0.97] transition-all touch-manipulation"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {cls.name}
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-5 py-9 flex-1 space-y-7">
        {/* Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--muted)] mb-2">
              <span>{cls.name}</span>
              {membership.batch && (
                <>
                  <span>·</span>
                  <span>{membership.batch}</span>
                </>
              )}
              <span>·</span>
              <span>{subjectStats.length} subjects</span>
              <span>·</span>
              <span>Target {TARGET}%</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">
              Summary
            </h1>
          </div>

          <Link
            href={`/classes/${classId}/attendance`}
            className="inline-flex items-center gap-1.5 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2 rounded-xl hover:opacity-90 active:scale-[0.97] transition-all touch-manipulation"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Mark attendance
          </Link>
        </div>

        {/* Focal Overall Standing Card */}
        <div className="surface-card relative overflow-hidden rounded-2xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-6">
          <span
            className={`absolute inset-x-0 top-0 h-[2px] ${
              overallTotal === 0
                ? 'bg-blue-500/60'
                : overallOk
                  ? 'bg-emerald-500'
                  : 'bg-red-500'
            }`}
          />

          <div className="flex items-center gap-6">
            <div className="tabular shrink-0">
              <ProgressRing
                percentage={overallTotal > 0 ? overallPct : 0}
                size={104}
                strokeWidth={8}
                showLabel={overallTotal > 0}
              />
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                Overall standing
              </span>
              <div className="font-mono text-3xl font-semibold tracking-[-0.03em] mt-1 tabular">
                {overallTotal > 0 ? `${overallPct}%` : '—'}
              </div>
              <p className="font-mono text-xs text-[var(--muted)] mt-1.5 tabular">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {totalPresent}P
                </span>{' '}
                ·{' '}
                <span className="text-red-500 dark:text-red-400">
                  {totalAbsent}A
                </span>{' '}
                · {overallTotal} total across {subjectStats.length} groups
              </p>
            </div>
          </div>

          {overallTotal > 0 && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border ${
                overallOk
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/25 text-red-700 dark:text-red-300'
              }`}
            >
              {overallOk ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {overallOk ? `Above ${TARGET}% target` : `Below ${TARGET}% target`}
            </div>
          )}
        </div>

        {/* Subject-wise Breakdown */}
        {subjectStats.length === 0 ? (
          <div className="surface-card rounded-2xl p-12 text-center">
            <p className="text-sm font-medium">No attendance marked yet.</p>
            <p className="text-xs text-[var(--muted)] mt-1">
              Mark a few lectures Present or Absent to see your breakdown here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subjectStats.map((sub) => {
              const info = getBunkInfo(sub.present, sub.total)
              const railColor =
                sub.pct >= TARGET
                  ? 'bg-emerald-500'
                  : sub.pct >= 70
                    ? 'bg-amber-500'
                    : 'bg-red-500'

              return (
                <div
                  key={sub.key}
                  className="surface-card relative overflow-hidden rounded-2xl p-5 flex flex-col justify-between gap-3"
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-[3px] ${railColor}`}
                  />

                  <div className="pl-1 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold tracking-[-0.02em] truncate">
                        {sub.name}
                      </h2>
                      <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5 tabular">
                        {sub.present} / {sub.total} attended
                      </p>
                    </div>
                    <span
                      className={`font-mono text-lg font-semibold tracking-[-0.02em] tabular shrink-0 ${
                        sub.pct >= TARGET
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500 dark:text-red-400'
                      }`}
                    >
                      {sub.pct}%
                    </span>
                  </div>

                  {/* Progress Track with physical 75% Benchmark Marker */}
                  <div className="pl-1 relative w-full h-2 bg-black/5 dark:bg-white/10 rounded-full overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all ${
                        sub.pct >= TARGET ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(100, sub.pct)}%` }}
                    />
                    <span
                      title={`${TARGET}% target`}
                      style={{ left: `${TARGET}%` }}
                      className="absolute -top-1 -bottom-1 w-[1.5px] bg-zinc-900/40 dark:bg-white/50 rounded-full pointer-events-none"
                    />
                  </div>

                  <p
                    className={`pl-1 text-[11px] font-medium ${
                      info.ok
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-500 dark:text-red-400'
                    }`}
                  >
                    {info.label}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}