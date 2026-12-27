import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Shield, GraduationCap } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BatchSelector } from '@/components/BatchSelector'
import { TimetableManager } from '@/components/TimetableManager'

export default async function ClassDetailPage({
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

  // Verify membership, role, and batch
  const { data: membership } = await supabase
    .from('class_members')
    .select(
      'role, batch, classes ( id, name, department, semester, academic_year )'
    )
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership) redirect('/dashboard')

  const cls = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes

  if (!cls) redirect('/dashboard')

  const isRep = membership.role === 'rep'

  // Fetch subjects & timetable slots
  const [{ data: subjects }, { data: slots }] = await Promise.all([
    supabase
      .from('subjects')
      .select('id, name, short_name, type')
      .eq('class_id', classId)
      .order('name'),
    supabase
      .from('timetable_slots')
      .select(
        'id, subject_id, day_of_week, start_time, end_time, room, batch, subjects ( name, short_name, type )'
      )
      .eq('class_id', classId),
  ])

  const normalizedSlots = (slots || []).map((s: any) => ({
    ...s,
    subjects: Array.isArray(s.subjects) ? s.subjects[0] : s.subjects,
  }))

  const availableBatches = Array.from(
    new Set(
      normalizedSlots
        .map((s) => s.batch)
        .filter((b): b is string => Boolean(b))
    )
  ).sort()

  const visibleSlots = membership.batch
    ? normalizedSlots.filter(
        (s) =>
          !s.batch ||
          s.batch.trim().toLowerCase() === membership.batch.trim().toLowerCase()
      )
    : normalizedSlots

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white active:scale-[0.97] active:opacity-75 transition-all touch-manipulation"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {cls.name}
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                {isRep ? (
                  <>
                    <Shield className="h-3 w-3" /> CR
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-3 w-3" /> Student
                  </>
                )}
              </span>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {cls.department ? `${cls.department} · ` : ''}Semester{' '}
              {cls.semester} · {cls.academic_year}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <BatchSelector
              classId={classId}
              currentBatch={membership.batch || null}
              availableBatches={availableBatches}
            />
            <Link
              href={`/classes/${classId}/attendance`}
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3.5 py-2 rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.97] active:opacity-90 transition-all touch-manipulation"
            >
              Mark attendance
            </Link>
            <Link
              href={`/classes/${classId}/summary`}
              className="inline-flex items-center gap-1.5 text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation"
            >
              Summary
            </Link>
            <Link
              href={`/classes/${classId}/leaderboard`}
              className="inline-flex items-center gap-1.5 text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation"
            >
              Leaderboard
            </Link>
            {isRep && (
              <Link
                href={`/classes/${classId}/manage`}
                className="inline-flex items-center gap-1.5 text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation"
              >
                <Shield className="h-3.5 w-3.5" />
                CR Panel
              </Link>
            )}
          </div>
        </div>

        <TimetableManager
          classId={classId}
          isRep={false}
          subjects={subjects || []}
          slots={visibleSlots}
        />
      </main>
    </div>
  )
}