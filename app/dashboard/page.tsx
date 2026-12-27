import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import {
  LogOut,
  CalendarCheck,
  Shield,
  GraduationCap,
  ChevronRight,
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

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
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
    className="fill-zinc-900 dark:fill-zinc-100"
  />
  <path
    d="M9.5 16.5L13.8 20.8L22.5 11.2"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="stroke-white dark:stroke-zinc-900"
  />
</svg>
            <span className="font-semibold tracking-tight">RollCall</span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-200 dark:active:bg-zinc-700 transition-all touch-manipulation"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <ThemeToggle />
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-200 dark:active:bg-zinc-700 transition-all touch-manipulation cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Hi, {profile?.full_name || 'Student'}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {hasClasses
              ? 'Click a class card to manage subjects, mark attendance, or view your summary.'
              : isAdmin
                ? `Signed in as ${user.email}. Join a class below, or open Admin to create one.`
                : `Signed in as ${user.email}. Enter your class invite code to get started.`}
          </p>
        </div>

        {hasClasses ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {memberships.map((m: any) => {
              const cls = Array.isArray(m.classes) ? m.classes[0] : m.classes
              if (!cls) return null

              const stat = statsByClass.get(cls.id)
              const pct = stat && stat.total > 0 ? stat.pct : null
              const lowCount = stat?.lowSubjects.length || 0

              return (
                <Link
                  key={cls.id}
                  href={`/classes/${cls.id}`}
                  className="block bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 active:scale-[0.99] active:bg-zinc-50 dark:active:bg-zinc-800/70 transition-all touch-manipulation rounded-2xl p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold tracking-tight">
                        {cls.name}
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {cls.department ? `${cls.department} · ` : ''}Semester{' '}
                        {cls.semester} · {cls.academic_year}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {m.role === 'rep' ? (
                          <>
                            <Shield className="h-3 w-3" /> CR
                          </>
                        ) : (
                          <>
                            <GraduationCap className="h-3 w-3" /> Student
                          </>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 text-zinc-400" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      {m.batch ? (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Lab batch:{' '}
                          <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                            {m.batch}
                          </span>
                        </p>
                      ) : (
                        <span className="text-xs text-zinc-400">
                          No batch selected
                        </span>
                      )}

                      {stat && stat.unmarkedToday > 0 && (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {stat.unmarkedToday} unmarked today
                        </span>
                      )}

                      {lowCount > 0 && (
                        <span
                          title={stat!.lowSubjects.join(', ')}
                          className="text-[11px] font-medium text-red-500 dark:text-red-400"
                        >
                          {lowCount === 1
                            ? `${stat!.lowSubjects[0]} below 75%`
                            : `${lowCount} subjects below 75%`}
                        </span>
                      )}
                    </div>

                    {pct !== null ? (
                      <ProgressRing
                        percentage={pct}
                        size={56}
                        strokeWidth={5}
                      />
                    ) : (
                      <span className="text-xs text-zinc-400">
                        No attendance yet
                      </span>
                    )}
                  </div>

                  {m.role === 'rep' && (
                    <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        Class invite code
                      </span>
                      <code className="text-xs font-semibold tracking-widest bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 rounded-md">
                        {cls.invite_code}
                      </code>
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        ) : (
          <ClassOnboarding isAdmin={false} />
        )}

        <div className="mt-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex items-center gap-3">
          <CalendarCheck className="h-5 w-5 text-zinc-400 dark:text-zinc-500 shrink-0" />
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {hasClasses
              ? 'Your attendance stats update automatically whenever you mark a lecture.'
              : 'Join a class using the invite code from your CR to start tracking attendance.'}
          </p>
        </div>
      </main>
    </div>
  )
}