import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import {
  LogOut,
  Shield,
  GraduationCap,
  ArrowUpRight,
  AlertCircle,
  Clock,
  CalendarCheck,
  BarChart3,
  Trophy,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { ClassOnboarding } from '@/components/ClassOnboarding'
import { ProgressRing } from '@/components/ProgressRing'
import {
  calculateGroupedAttendance,
  type RawAttendanceEntry,
} from '@/utils/attendance'

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function getFormattedTodayIST() {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date())
}

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, is_admin')
    .eq('id', user.id)
    .single()

  const isAdmin = Boolean(profile?.is_admin)

  // Fetch classes this user belongs to
  const { data: memberships } = await supabase
    .from('class_members')
    .select(`
      role,
      batch,
      classes (
        id,
        name,
        department,
        semester,
        academic_year,
        invite_code
      )
    `)
    .eq('user_id', user.id)

  // Fetch attendance stats per class (using grouped subject average)
  const classIds = (memberships || [])
    .map((m: any) =>
      Array.isArray(m.classes) ? m.classes[0]?.id : m.classes?.id
    )
    .filter(Boolean) as string[]

  const statsByClass = new Map<
    string,
    {
      pct: number
      present: number
      total: number
      lowSubjects: string[]
      unmarkedToday: number
    }
  >()

  let totalUnmarkedToday = 0

  if (classIds.length > 0) {
    const [{ data: lectures }, { data: attendance }] = await Promise.all([
      supabase
        .from('lectures')
        .select('id, class_id, batch, lecture_date, subjects ( name, short_name )')
        .in('class_id', classIds)
        .eq('is_cancelled', false),
      supabase
        .from('attendance')
        .select('lecture_id, status')
        .eq('user_id', user.id),
    ])

    const todayIST = getTodayIST()
    const markedSet = new Set((attendance || []).map((a) => a.lecture_id))
    const unmarkedTodayByClass = new Map<string, number>()

    const batchByClass = new Map<string, string | null>()
    for (const m of memberships || []) {
      const cls = Array.isArray(m.classes) ? m.classes[0] : m.classes
      if (cls) batchByClass.set(cls.id, m.batch || null)
    }

    const lectureInfo = new Map<
      string,
      { classId: string; subjectName: string }
    >()
    for (const l of (lectures || []) as any[]) {
      const myBatch = batchByClass.get(l.class_id)
      if (
        myBatch &&
        l.batch &&
        l.batch.trim().toLowerCase() !== myBatch.trim().toLowerCase()
      ) {
        continue
      }

      if (l.lecture_date === todayIST && !markedSet.has(l.id)) {
        unmarkedTodayByClass.set(
          l.class_id,
          (unmarkedTodayByClass.get(l.class_id) || 0) + 1
        )
        totalUnmarkedToday += 1
      }

      const sub = Array.isArray(l.subjects) ? l.subjects[0] : l.subjects
      if (sub) {
        lectureInfo.set(l.id, {
          classId: l.class_id,
          subjectName: sub.short_name || sub.name,
        })
      }
    }

    const entriesByClass = new Map<string, RawAttendanceEntry[]>()
    for (const a of attendance || []) {
      const info = lectureInfo.get(a.lecture_id)
      if (!info) continue
      const list = entriesByClass.get(info.classId) || []
      list.push({
        subjectName: info.subjectName,
        status: a.status as 'present' | 'absent',
      })
      entriesByClass.set(info.classId, list)
    }

    for (const cid of classIds) {
      const list = entriesByClass.get(cid) || []
      const res = calculateGroupedAttendance(list)
      const lowSubjects = res.subjects
        .filter((s) => s.pct < 75)
        .map((s) => s.name)

      statsByClass.set(cid, {
        pct: res.overallPct,
        present: res.totalPresent,
        total: res.overallTotal,
        lowSubjects,
        unmarkedToday: unmarkedTodayByClass.get(cid) || 0,
      })
    }
  }

  async function signOut() {
    'use server'
    const supabase = await createClient()
    await supabase.auth.signOut()
    redirect('/login')
  }

  const hasClasses = memberships && memberships.length > 0
  const firstName = (profile?.full_name || 'Student').split(' ')[0]

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 32 32"
              fill="none"
              className="h-6 w-6 shrink-0"
            >
              <rect
                width="32"
                height="32"
                rx="8"
                className="fill-zinc-950 dark:fill-white"
              />
              <path
                d="M9.5 16.5L13.8 20.8L22.5 11.2"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-white dark:stroke-zinc-950"
              />
            </svg>
            <span className="font-semibold tracking-[-0.02em] text-sm">
              RollCall
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link
                href="/admin"
                className="h-8 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)] rounded-lg px-2.5 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <ThemeToggle />
            <form action={signOut}>
              <button
                type="submit"
                aria-label="Sign out"
                className="h-8 w-8 sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)] rounded-lg sm:px-2.5 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-5 py-10 flex-1">
        {/* Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-7 mb-8 border-b border-[var(--line)]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)] mb-2">
              {getFormattedTodayIST()}
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">
              Hey, {firstName}
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1.5">
              {hasClasses
                ? 'Jump into today’s lectures or check your 75% standing.'
                : isAdmin
                  ? `Signed in as ${user.email}. Join a class below or open Admin.`
                  : `Signed in as ${user.email}.`}
            </p>
          </div>

          {hasClasses && totalUnmarkedToday > 0 && (
            <div className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span className="tabular">{totalUnmarkedToday}</span> unmarked today
            </div>
          )}
        </div>

        {hasClasses ? (
          (() => {
            const m: any = memberships[0]
            const cls = Array.isArray(m.classes) ? m.classes[0] : m.classes
            if (!cls) return null

            const stat = statsByClass.get(cls.id)
            const pct = stat && stat.total > 0 ? stat.pct : null
            const lowCount = stat?.lowSubjects.length || 0
            const unmarked = stat?.unmarkedToday || 0
            const isRep = m.role === 'rep'

            const topBarColor =
              lowCount > 0
                ? 'bg-red-500/80'
                : unmarked > 0
                  ? 'bg-amber-500/80'
                  : 'bg-blue-500/70'

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Primary Class Card */}
                <Link
                  href={`/classes/${cls.id}`}
                  className="lg:col-span-7 group surface-card relative overflow-hidden rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/40 active:scale-[0.99] touch-manipulation"
                >
                  <span
                    className={`absolute inset-x-0 top-0 h-[2px] ${topBarColor} opacity-80 group-hover:opacity-100 transition-opacity`}
                  />

                  <div className="flex items-start justify-between gap-4">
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
                        <span>·</span>
                        <span>Sem {cls.semester}</span>
                        {m.batch && (
                          <>
                            <span>·</span>
                            <span>{m.batch}</span>
                          </>
                        )}
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] truncate">
                        {cls.name}
                      </h2>
                      <p className="text-xs text-[var(--muted)] mt-1 truncate">
                        {cls.department ? `${cls.department} · ` : ''}
                        {cls.academic_year}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-3">
                      {pct !== null && (
                        <div className="tabular">
                          <ProgressRing
                            percentage={pct}
                            size={60}
                            strokeWidth={5}
                          />
                        </div>
                      )}
                      <span className="h-8 w-8 rounded-lg border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] flex items-center justify-center text-[var(--muted)] group-hover:text-[var(--ink)] group-hover:border-blue-500/40 transition-colors">
                        <ArrowUpRight className="h-4 w-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>

                  {/* Mini Stat Strip */}
                  <div className="mt-7 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.02] px-3.5 py-2.5">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        Attended
                      </span>
                      <span className="mt-0.5 block text-sm font-semibold tabular">
                        {pct !== null ? `${stat!.present}/${stat!.total}` : '—'}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.02] px-3.5 py-2.5">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        Unmarked
                      </span>
                      <span
                        className={`mt-0.5 inline-flex items-center gap-1 text-sm font-semibold tabular ${
                          unmarked > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : ''
                        }`}
                      >
                        {unmarked > 0 && <Clock className="h-3.5 w-3.5" />}
                        {unmarked}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.02] px-3.5 py-2.5">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        Below 75%
                      </span>
                      <span
                        title={stat?.lowSubjects.join(', ') || undefined}
                        className={`mt-0.5 inline-flex items-center gap-1 text-sm font-semibold tabular ${
                          lowCount > 0 ? 'text-red-500 dark:text-red-400' : ''
                        }`}
                      >
                        {lowCount > 0 && <AlertCircle className="h-3.5 w-3.5" />}
                        {lowCount}
                      </span>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-6 pt-4 border-t border-[var(--line)] flex items-center justify-between gap-3">
                    <span className="text-xs text-[var(--muted)]">
                      {lowCount > 0
                        ? `${stat!.lowSubjects.join(', ')} below 75%`
                        : pct !== null
                          ? 'Open timetable & class view'
                          : 'No attendance marked yet — tap to start'}
                    </span>

                    {cls.invite_code && (
                      <code className="shrink-0 text-[11px] font-mono font-semibold tracking-[0.2em] px-2.5 py-1 rounded-md bg-black/5 dark:bg-white/5 border border-[var(--line)]">
                        {cls.invite_code}
                      </code>
                    )}
                  </div>
                </Link>

                {/* Quick Actions Panel */}
                <div className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
                  <div className="space-y-4">
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                      Quick actions
                    </p>
                    <div className="flex flex-col gap-2.5">
                      <Link
                        href={`/classes/${cls.id}/attendance`}
                        className="group flex items-center justify-between rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-3 text-xs font-medium hover:opacity-90 active:scale-[0.99] transition-all touch-manipulation"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <CalendarCheck className="h-4 w-4" />
                          Mark today’s attendance
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </Link>

                      <Link
                        href={`/classes/${cls.id}/summary`}
                        className="group flex items-center justify-between rounded-xl border border-[var(--line)] bg-black/[0.015] dark:bg-white/[0.02] px-4 py-3 text-xs font-medium text-[var(--ink)] hover:border-blue-500/40 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] transition-all touch-manipulation"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <BarChart3 className="h-4 w-4 text-[var(--muted)]" />
                          75% subject summary
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </Link>

                      <Link
                        href={`/classes/${cls.id}/leaderboard`}
                        className="group flex items-center justify-between rounded-xl border border-[var(--line)] bg-black/[0.015] dark:bg-white/[0.02] px-4 py-3 text-xs font-medium text-[var(--ink)] hover:border-blue-500/40 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] transition-all touch-manipulation"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Trophy className="h-4 w-4 text-[var(--muted)]" />
                          Class leaderboard
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </Link>

                      {isRep && (
                        <Link
                          href={`/classes/${cls.id}/manage`}
                          className="group flex items-center justify-between rounded-xl border border-[var(--line)] bg-black/[0.015] dark:bg-white/[0.02] px-4 py-3 text-xs font-medium text-[var(--ink)] hover:border-blue-500/40 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] transition-all touch-manipulation"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            CR Panel
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                        </Link>
                      )}
                    </div>
                  </div>

                  <p className="mt-6 pt-4 border-t border-[var(--line)] text-xs text-[var(--muted)]">
                    Grouped subject averages update in real time as you mark attendance.
                  </p>
                </div>
              </div>
            )
          })()
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className={isAdmin ? 'lg:col-span-12' : 'lg:col-span-7'}>
              <ClassOnboarding isAdmin={isAdmin} />
            </div>

            {!isAdmin && (
              <div className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
                <div className="space-y-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    What to expect
                  </p>
                  <ul className="space-y-3.5 text-sm text-[var(--muted)]">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
                      <span>
                        <strong className="text-[var(--ink)] font-medium">
                          Daily lectures:
                        </strong>{' '}
                        Mark present or absent date-by-date in IST.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span>
                        <strong className="text-[var(--ink)] font-medium">
                          75% tracking:
                        </strong>{' '}
                        Grouped subject averages and safe-bunk counts.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                      <span>
                        <strong className="text-[var(--ink)] font-medium">
                          Batch filtering:
                        </strong>{' '}
                        Only your labs and tutorials count once you pick a batch.
                      </span>
                    </li>
                  </ul>
                </div>

                <p className="mt-6 pt-4 border-t border-[var(--line)] text-xs text-[var(--muted)]">
                  Don’t have a code yet? Ask your CR for your division’s 6-character code.
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}