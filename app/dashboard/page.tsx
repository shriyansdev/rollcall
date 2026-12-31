import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import {
  LogOut,
  Shield,
  Crown,
  GraduationCap,
  ArrowUpRight,
  AlertCircle,
  Clock,
  Check,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { InstallPrompt } from '@/components/InstallPrompt'
import { ClassOnboarding } from '@/components/ClassOnboarding'
import { ProgressRing } from '@/components/ProgressRing'
import { CopyInviteCode } from '@/components/CopyInviteCode'
import {
  NotificationBell,
  type NotificationItem,
} from '@/components/NotificationBell'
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

function getCurrentWeekDatesIST(todayStr: string) {
  const [y, m, d] = todayStr.split('-').map(Number)
  const today = new Date(Date.UTC(y, m - 1, d))
  const day = today.getUTCDay() // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day

  const monday = new Date(today)
  monday.setUTCDate(today.getUTCDate() + diffToMonday)

  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return labels.map((label, i) => {
    const dt = new Date(monday)
    dt.setUTCDate(monday.getUTCDate() + i)
    const dateStr = dt.toISOString().slice(0, 10)
    const dayNum = dt.getUTCDate()
    return {
      label,
      dayNum,
      dateStr,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
    }
  })
}

type DayStatus = 'done' | 'pending' | 'upcoming' | 'empty'

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const [{ data: profile }, { data: memberships }, { data: notifications }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, is_admin')
        .eq('id', user.id)
        .single(),
      supabase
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
        .eq('user_id', user.id),
      supabase
        .from('notifications')
        .select('id, type, title, body, href, is_read, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30),
    ])

  const isAdmin = Boolean(profile?.is_admin)

  const classIds = (memberships || [])
    .map((m: any) =>
      Array.isArray(m.classes) ? m.classes[0]?.id : m.classes?.id
    )
    .filter(Boolean) as string[]

  // Find the first class where this user is a CR (for the header shortcut)
  const crMembership = (memberships || []).find((m: any) => m.role === 'rep')
  const crClass = crMembership
    ? Array.isArray(crMembership.classes)
      ? crMembership.classes[0]
      : crMembership.classes
    : null

  let pendingRequestsCount = 0
  if (crClass?.id) {
    const { count } = await supabase
      .from('change_requests')
      .select('id', { count: 'exact', head: true })
      .eq('class_id', crClass.id)
      .eq('status', 'pending')

    pendingRequestsCount = count || 0
  }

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

  const todayIST = getTodayIST()
  const weekDays = getCurrentWeekDatesIST(todayIST)
  const dayCounts = new Map<string, { total: number; marked: number }>()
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

      const prev = dayCounts.get(l.lecture_date) || { total: 0, marked: 0 }
      prev.total += 1
      if (markedSet.has(l.id)) prev.marked += 1
      dayCounts.set(l.lecture_date, prev)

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

  const primaryClass = hasClasses
    ? Array.isArray(memberships[0].classes)
      ? memberships[0].classes[0]
      : memberships[0].classes
    : null

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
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

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isAdmin && (
              <Link
                href="/admin"
                aria-label="Admin panel"
                title="Admin panel"
                className="h-8 w-8 sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)] rounded-lg sm:px-2.5 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            {crClass && (
              <Link
                href={`/classes/${crClass.id}/manage`}
                aria-label="CR Panel"
                title="CR Panel"
                className="relative h-8 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)] rounded-full px-2.5 sm:px-3 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>CR Panel</span>
                {pendingRequestsCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-mono font-bold tabular">
                    {pendingRequestsCount}
                  </span>
                )}
              </Link>
            )}

            <div className={isAdmin || crClass ? 'hidden sm:block' : 'block'}>
              <InstallPrompt />
            </div>

            <NotificationBell
              initialNotifications={(notifications || []) as NotificationItem[]}
            />

            <ThemeToggle />

            <form action={signOut}>
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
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
        {(isAdmin || crClass) && (
          <div className="sm:hidden flex justify-end mb-4">
            <InstallPrompt />
          </div>
        )}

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
                ? `Open ${primaryClass?.name || 'your class'} to mark today’s lectures or check your 75% standing.`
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
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {memberships.map((m: any) => {
                const cls = Array.isArray(m.classes) ? m.classes[0] : m.classes
                if (!cls) return null

                const stat = statsByClass.get(cls.id)
                const pct = stat && stat.total > 0 ? stat.pct : null
                const lowCount = stat?.lowSubjects.length || 0
                const unmarked = stat?.unmarkedToday || 0

                const topBarColor =
                  lowCount > 0
                    ? 'bg-red-500/80'
                    : unmarked > 0
                      ? 'bg-amber-500/80'
                      : 'bg-blue-500/60'

                return (
                  <Link
                    key={cls.id}
                    href={`/classes/${cls.id}`}
                    className="lg:col-span-7 group surface-card relative overflow-hidden rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/40 active:scale-[0.99] touch-manipulation"
                  >
                    {/* Subtle top signal line */}
                    <span
                      className={`absolute inset-x-0 top-0 h-[2px] ${topBarColor} opacity-70 group-hover:opacity-100 transition-opacity`}
                    />

                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--muted)] mb-1.5">
                          {m.role === 'rep' ? (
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

                        <h2 className="text-2xl font-semibold tracking-[-0.02em] truncate">
                          {cls.name}
                        </h2>
                        <p className="text-xs text-[var(--muted)] mt-0.5 truncate">
                          {cls.department ? `${cls.department} · ` : ''}
                          {cls.academic_year}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-2">
                        <ArrowUpRight className="h-4 w-4 text-[var(--muted)] group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                    </div>

                    <div className="mt-7 flex items-end justify-between gap-4">
                      <div className="flex flex-col gap-1.5 text-xs">
                        {unmarked > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span className="tabular">{unmarked}</span> unmarked today
                          </span>
                        )}

                        {lowCount > 0 && (
                          <span
                            title={stat!.lowSubjects.join(', ')}
                            className="inline-flex items-center gap-1.5 font-medium text-red-500 dark:text-red-400"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {lowCount === 1
                              ? `${stat!.lowSubjects[0]} below 75%`
                              : `${lowCount} subjects below 75%`}
                          </span>
                        )}

                        {unmarked === 0 && lowCount === 0 && (
                          <span className="text-[var(--muted)]">
                            {pct !== null
                              ? `${stat!.present} of ${stat!.total} lectures attended`
                              : 'No attendance marked yet'}
                          </span>
                        )}
                      </div>

                      {pct !== null && (
                        <div className="tabular shrink-0">
                          <ProgressRing
                            percentage={pct}
                            size={58}
                            strokeWidth={5}
                          />
                        </div>
                      )}
                    </div>

                    {cls.invite_code && (
                      <div className="mt-6 pt-3.5 border-t border-[var(--line)] flex items-center justify-between">
                        <span className="text-[11px] uppercase tracking-wider font-mono text-[var(--muted)]">
                          Invite code
                        </span>
                        <CopyInviteCode code={cls.invite_code} />
                      </div>
                    )}
                  </Link>
                )
              })}

              {/* This Week's Progress (Mon–Sat) */}
              {primaryClass && (
                <div className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                        This week
                      </p>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        Mon – Sat
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {weekDays.map((day) => {
                        const counts = dayCounts.get(day.dateStr)
                        let status: DayStatus = 'empty'

                        if (day.isFuture) {
                          status = 'upcoming'
                        } else if (counts && counts.total > 0) {
                          status =
                            counts.marked >= counts.total ? 'done' : 'pending'
                        }

                        const boxClasses = day.isToday
                          ? 'border-blue-500/50 bg-blue-500/5'
                          : day.isFuture
                            ? 'border-[var(--line)]/70 bg-black/[0.01] dark:bg-white/[0.01] opacity-65 cursor-default'
                            : 'border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.02]'

                        const content = (
                          <>
                            <span
                              className={`font-mono text-[10px] uppercase ${
                                day.isToday
                                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                                  : 'text-[var(--muted)]'
                              }`}
                            >
                              {day.label}
                            </span>

                            <span className="text-xs font-semibold tabular">
                              {day.dayNum}
                            </span>

                            {status === 'done' ? (
                              <span className="h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <Check className="h-3 w-3" strokeWidth={2.5} />
                              </span>
                            ) : status === 'pending' ? (
                              <span className="h-5 w-5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              </span>
                            ) : (
                              <span className="h-5 w-5 rounded-full flex items-center justify-center text-[var(--muted)]/50 text-xs font-mono">
                                –
                              </span>
                            )}
                          </>
                        )

                        const title =
                          status === 'done'
                            ? `${day.label} ${day.dayNum}: All marked (${counts!.marked}/${counts!.total})`
                            : status === 'pending'
                              ? `${day.label} ${day.dayNum}: ${counts!.marked}/${counts!.total} marked`
                              : status === 'upcoming'
                                ? `${day.label} ${day.dayNum}: Upcoming`
                                : `${day.label} ${day.dayNum}: No lectures recorded`

                        if (day.isFuture) {
                          return (
                            <div
                              key={day.dateStr}
                              aria-disabled="true"
                              title={title}
                              className={`rounded-xl border px-1.5 py-3.5 flex flex-col items-center gap-2 ${boxClasses}`}
                            >
                              {content}
                            </div>
                          )
                        }

                        return (
                          <Link
                            key={day.dateStr}
                            href={`/classes/${primaryClass.id}/attendance?date=${day.dateStr}`}
                            title={title}
                            className={`rounded-xl border px-1.5 py-3.5 flex flex-col items-center gap-2 transition-all hover:border-blue-500/40 active:scale-[0.97] touch-manipulation ${boxClasses}`}
                          >
                            {content}
                          </Link>
                        )
                      })}
                    </div>
                  </div>

                  <div className="mt-6 pt-3.5 border-t border-[var(--line)] flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Marked
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Pending
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[var(--muted)]/60">–</span>
                      Upcoming / none
                    </span>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-10 text-center text-[11px] font-mono text-[var(--muted)] tracking-wide">
              Grouped subject averages update in real time as you mark attendance.
            </p>
          </>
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