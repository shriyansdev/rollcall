import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Trophy, Crown } from 'lucide-react'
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

  const topThree = rankings.slice(0, 3)
  const rest = rankings.slice(3)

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

      <main className="max-w-4xl w-full mx-auto px-5 py-9 flex-1 space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--muted)] mb-2">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span>{cls.name}</span>
              <span>·</span>
              <span>Opt-in</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">
              Leaderboard
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              Hidden by default until you opt in. Ranked by grouped subject average.
            </p>
          </div>

          <LeaderboardToggle
            classId={classId}
            initialOptIn={Boolean(membership.show_on_leaderboard)}
          />
        </div>

        {rankings.length === 0 ? (
          <div className="surface-card rounded-2xl p-12 text-center">
            <p className="text-sm font-medium">
              No one has joined the leaderboard yet.
            </p>
            <p className="text-xs text-[var(--muted)] mt-1">
              Toggle the switch above to opt in and claim the first spot.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Typographic Podium */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              {topThree.map((student, idx) => {
                const rank = idx + 1
                const isMe = student.userId === user.id
                const aboveCutoff = student.pct >= 75

                const orderClass =
                  rank === 1
                    ? 'sm:order-2 sm:py-7 border-amber-500/40 shadow-[0_0_40px_-16px_rgba(245,158,11,0.35)]'
                    : rank === 2
                      ? 'sm:order-1'
                      : 'sm:order-3'

                return (
                  <div
                    key={student.userId}
                    className={`surface-card relative overflow-hidden rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${orderClass}`}
                  >
                    {rank === 1 && (
                      <span className="absolute inset-x-0 top-0 h-[2px] bg-amber-400" />
                    )}

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--muted)]">
                        0{rank}
                      </span>
                      {rank === 1 ? (
                        <Crown className="h-4 w-4 text-amber-500" />
                      ) : (
                        <span className="font-mono text-[10px] text-[var(--muted)]">
                          {student.batch || 'ALL'}
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-base font-semibold tracking-[-0.02em] truncate">
                          {student.fullName}
                        </p>
                        {isMe && (
                          <span className="shrink-0 font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-400">
                            You
                          </span>
                        )}
                      </div>
                      {rank === 1 && student.batch && (
                        <p className="text-xs font-mono text-[var(--muted)] mt-0.5">
                          {student.batch}
                        </p>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between pt-2 border-t border-[var(--line)]">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                        75% cutoff
                      </span>
                      <span
                        className={`font-mono text-2xl font-semibold tracking-[-0.03em] tabular ${
                          aboveCutoff
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-500 dark:text-red-400'
                        }`}
                      >
                        {student.pct}%
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Remaining Rankings (#4 onwards) */}
            {rest.length > 0 && (
              <div className="surface-card rounded-2xl divide-y divide-[var(--line)] overflow-hidden">
                {rest.map((student, idx) => {
                  const rank = idx + 4
                  const isMe = student.userId === user.id
                  const aboveCutoff = student.pct >= 75

                  return (
                    <div
                      key={student.userId}
                      className={`px-5 py-4 flex items-center justify-between gap-4 ${
                        isMe ? 'bg-blue-500/[0.05]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="w-7 font-mono text-xs text-[var(--muted)] tabular">
                          {String(rank).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">
                              {student.fullName}
                            </p>
                            {isMe && (
                              <span className="shrink-0 font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                You
                              </span>
                            )}
                          </div>
                          {student.batch && (
                            <p className="text-[11px] font-mono text-[var(--muted)]">
                              {student.batch}
                            </p>
                          )}
                        </div>
                      </div>

                      <span
                        className={`font-mono text-sm font-semibold tabular ${
                          aboveCutoff
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-500 dark:text-red-400'
                        }`}
                      >
                        {student.pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}