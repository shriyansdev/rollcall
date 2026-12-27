import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Trophy } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { LeaderboardToggle } from '@/components/LeaderboardToggle'
import {
  calculateGroupedAttendance,
  type RawAttendanceEntry,
} from '@/utils/attendance'

export default async function LeaderboardPage({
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

  // Verify membership & current opt-in status
  const { data: membership } = await supabase
    .from('class_members')
    .select('show_on_leaderboard, classes ( id, name )')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership) redirect('/dashboard')

  const cls = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes
  if (!cls) redirect('/dashboard')

  // Fetch opted-in classmates' raw attendance via security-definer RPC
  const { data: rows } = await supabase.rpc('get_class_leaderboard_data', {
    target_class_id: classId,
  })

  // Group rows by user and compute MU-style subject average
  const byUser = new Map<
    string,
    {
      userId: string
      fullName: string
      batch: string | null
      entries: RawAttendanceEntry[]
    }
  >()

  for (const r of (rows || []) as any[]) {
    if (!byUser.has(r.user_id)) {
      byUser.set(r.user_id, {
        userId: r.user_id,
        fullName: r.full_name,
        batch: r.batch,
        entries: [],
      })
    }
    byUser.get(r.user_id)!.entries.push({
      subjectName: r.subject_name,
      status: r.status as 'present' | 'absent',
    })
  }

  const rankings = Array.from(byUser.values())
    .map((u) => {
      const calc = calculateGroupedAttendance(u.entries)
      return {
        userId: u.userId,
        fullName: u.fullName,
        batch: u.batch,
        pct: calc.overallPct,
        subjectCount: calc.subjects.length,
      }
    })
    .sort((a, b) => b.pct - a.pct || a.fullName.localeCompare(b.fullName))

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <h1 className="text-2xl font-semibold tracking-tight">
                Leaderboard
              </h1>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {cls.name} · Opt-in only (hidden by default until you turn it on)
            </p>
          </div>

          <LeaderboardToggle
            classId={classId}
            initialOptIn={Boolean(membership.show_on_leaderboard)}
          />
        </div>

        {rankings.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No one has joined the leaderboard yet.
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Toggle the button above to opt in and appear here.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
            {rankings.map((student, idx) => {
              const rank = idx + 1
              const isMe = student.userId === user.id
              return (
                <div
                  key={student.userId}
                  className={`px-5 py-4 flex items-center justify-between gap-4 ${
                    isMe ? 'bg-zinc-50/80 dark:bg-zinc-800/40' : ''
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`w-7 text-center text-sm font-semibold ${
                        rank === 1
                          ? 'text-amber-500'
                          : rank === 2
                          ? 'text-zinc-400'
                          : rank === 3
                          ? 'text-amber-700'
                          : 'text-zinc-500'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div>
                      <p className="text-sm font-medium">
                        {student.fullName}
                        {isMe && (
                          <span className="ml-2 text-[10px] uppercase px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                            You
                          </span>
                        )}
                      </p>
                      {student.batch && (
                        <p className="text-xs text-zinc-400">{student.batch}</p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-sm font-semibold px-2.5 py-1 rounded-md ${
                      student.pct >= 75
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {student.pct}%
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}