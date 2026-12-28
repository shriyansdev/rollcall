import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import {
  ArrowLeft,
  Shield,
  GraduationCap,
  CalendarCheck,
  BarChart3,
  Trophy,
} from 'lucide-react'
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

  let pendingCount = 0
  if (isRep) {
    const { count } = await supabase
      .from('change_requests')
      .select('id', { count: 'exact', head: true })
      .eq('class_id', classId)
      .eq('status', 'pending')
    pendingCount = count || 0
  }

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
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] active:scale-[0.97] transition-all touch-manipulation"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-5 py-9 flex-1 space-y-6">
        {/* Editorial Header */}
        <div className="flex items-end justify-between gap-3 pb-6 border-b border-[var(--line)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--muted)] mb-2 flex-wrap">
              {isRep ? (
                <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                  <Shield className="h-3 w-3" /> CR
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-3 w-3" /> Student
                </span>
              )}
              {cls.department && (
                <>
                  <span>·</span>
                  <span>{cls.department}</span>
                </>
              )}
              <span>·</span>
              <span>Sem {cls.semester}</span>
              <span>·</span>
              <span>{cls.academic_year}</span>
            </div>

            <h1 className="text-3xl font-semibold tracking-[-0.03em] truncate">
              {cls.name}
            </h1>
          </div>

          <div className="shrink-0">
            <BatchSelector
              classId={classId}
              currentBatch={membership.batch || null}
              availableBatches={availableBatches}
            />
          </div>
        </div>

        {/* Action Navigation Strip */}
        <nav className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <Link
            href={`/classes/${classId}/attendance`}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2.5 sm:py-2 rounded-xl hover:opacity-90 active:scale-[0.97] transition-all touch-manipulation whitespace-nowrap"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Mark attendance
          </Link>

          <Link
            href={`/classes/${classId}/summary`}
            className="surface-card inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] px-3.5 py-2.5 sm:py-2 rounded-xl hover:border-blue-500/40 active:scale-[0.97] transition-all touch-manipulation whitespace-nowrap"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Summary
          </Link>

          <Link
            href={`/classes/${classId}/leaderboard`}
            className="surface-card inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] px-3.5 py-2.5 sm:py-2 rounded-xl hover:border-blue-500/40 active:scale-[0.97] transition-all touch-manipulation whitespace-nowrap"
          >
            <Trophy className="h-3.5 w-3.5" />
            Leaderboard
          </Link>

          {isRep && (
            <Link
              href={`/classes/${classId}/manage`}
              className="surface-card col-span-2 sm:col-span-1 inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-blue-600 dark:hover:text-blue-400 px-3.5 py-2.5 sm:py-2 rounded-xl hover:border-blue-500/40 active:scale-[0.97] transition-all touch-manipulation whitespace-nowrap"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>CR Panel</span>
              {pendingCount > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-mono font-semibold tabular">
                  {pendingCount}
                </span>
              )}
            </Link>
          )}
        </nav>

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