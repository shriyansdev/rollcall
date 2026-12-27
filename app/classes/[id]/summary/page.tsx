import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react'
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
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href={`/classes/${classId}`}
            className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white active:scale-[0.97] active:opacity-75 transition-all touch-manipulation"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {cls.name}
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Attendance summary
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {cls.name}
              {membership.batch ? ` · ${membership.batch}` : ''} · Average of {subjectStats.length} subjects · Target {TARGET}%
            </p>
          </div>
          <Link
            href={`/classes/${classId}/attendance`}
            className="text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3.5 py-2 rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.97] active:opacity-90 transition-all touch-manipulation"
          >
            Mark attendance
          </Link>
        </div>

        {/* Overall Card with Circular Progress Ring */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <ProgressRing
              percentage={overallTotal > 0 ? overallPct : 0}
              size={104}
              strokeWidth={9}
              showLabel={overallTotal > 0}
            />
            <div>
              <span className="text-xs uppercase tracking-wide text-zinc-500">
                Overall attendance
              </span>
              <div className="text-2xl font-semibold tracking-tight mt-0.5">
                {overallTotal > 0 ? `${overallPct}%` : '—'}
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                {totalPresent} present · {totalAbsent} absent · {overallTotal} total lectures across {subjectStats.length} groups
              </p>
            </div>
          </div>

          {overallTotal > 0 && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg ${
                overallOk
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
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
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No attendance marked yet.
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Mark a few lectures Present or Absent to see your breakdown here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subjectStats.map((sub) => {
              const info = getBunkInfo(sub.present, sub.total)
              const accentClass =
                sub.pct >= TARGET
                  ? 'border-l-emerald-500'
                  : sub.pct >= 70
                  ? 'border-l-amber-500'
                  : 'border-l-red-500'

              return (
                <div
                  key={sub.key}
                  className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 border-l-4 ${accentClass} rounded-2xl p-5`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold">{sub.name}</h2>
                    <span
                      className={`text-sm font-semibold ${
                        sub.pct >= TARGET
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500'
                      }`}
                    >
                      {sub.pct}%
                    </span>
                  </div>

                  <p className="text-xs text-zinc-500 mt-1">
                    {sub.present} / {sub.total} attended (theory + lab/tut)
                  </p>

                  <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden mt-3">
                    <div
                      className={`h-full rounded-full ${
                        sub.pct >= TARGET ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(100, sub.pct)}%` }}
                    />
                  </div>

                  <p
                    className={`text-[11px] font-medium mt-2.5 ${
                      info.ok
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-500'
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