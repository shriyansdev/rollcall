import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Shield, GraduationCap } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BatchSelector } from '@/components/BatchSelector'
import {
  AttendanceTracker,
  type LectureItem,
} from '@/components/AttendanceTracker'

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function getIsoDayOfWeek(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const day = new Date(y, m - 1, d).getDay() // 0 = Sun, 1 = Mon ... 6 = Sat
  return day === 0 ? 7 : day
}

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ date?: string }>
}) {
  const { id: classId } = await params
  const { date: dateParam } = await searchParams
  const selectedDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : getTodayIST()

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

  const isRep = membership.role === 'rep'

  // 2. Check if this class uses batches and enforce selection
  const { data: batchRows } = await supabase
    .from('timetable_slots')
    .select('batch')
    .eq('class_id', classId)
    .not('batch', 'is', null)

  const availableBatches = Array.from(
    new Set(
      (batchRows || [])
        .map((r) => r.batch)
        .filter((b): b is string => Boolean(b))
    )
  ).sort()

  const needsBatch = availableBatches.length > 0 && !membership.batch

  let lectures: LectureItem[] = []

  if (!needsBatch) {
    const dayOfWeek = getIsoDayOfWeek(selectedDate)

    // 3. Auto-generate lectures for this date from timetable_slots if missing
    const { data: daySlots } = await supabase
      .from('timetable_slots')
      .select('id, subject_id, start_time, end_time, room, batch')
      .eq('class_id', classId)
      .eq('day_of_week', dayOfWeek)

    if (daySlots && daySlots.length > 0) {
      const rows = daySlots.map((s) => ({
        class_id: classId,
        subject_id: s.subject_id,
        timetable_slot_id: s.id,
        lecture_date: selectedDate,
        start_time: s.start_time,
        end_time: s.end_time,
        room: s.room,
        batch: s.batch,
      }))

      await supabase.from('lectures').upsert(rows, {
        onConflict: 'timetable_slot_id,lecture_date',
        ignoreDuplicates: true,
      })
    }

    // 4. Fetch dated lectures for this date
    const { data: lecturesData } = await supabase
      .from('lectures')
      .select(
        'id, start_time, end_time, room, batch, is_cancelled, subjects ( name, short_name, type )'
      )
      .eq('class_id', classId)
      .eq('lecture_date', selectedDate)
      .order('start_time', { ascending: true })

    // 5. Filter by the student's batch (case-insensitive)
    const filteredLectures = (lecturesData || []).filter((l) => {
      if (!membership.batch || !l.batch) return true
      return (
        l.batch.trim().toLowerCase() === membership.batch.trim().toLowerCase()
      )
    })

    // 6. Fetch this user's attendance records for those lectures
    const lectureIds = filteredLectures.map((l) => l.id)
    const statusMap = new Map<string, 'present' | 'absent'>()

    if (lectureIds.length > 0) {
      const { data: attRows } = await supabase
        .from('attendance')
        .select('lecture_id, status')
        .eq('user_id', user.id)
        .in('lecture_id', lectureIds)

      for (const r of attRows || []) {
        statusMap.set(r.lecture_id, r.status as 'present' | 'absent')
      }
    }

    lectures = filteredLectures.map((l: any) => {
      const sub = Array.isArray(l.subjects) ? l.subjects[0] : l.subjects
      return {
        id: l.id,
        subjectName: sub?.short_name || sub?.name || 'Subject',
        subjectType: sub?.type || 'lecture',
        startTime: l.start_time,
        endTime: l.end_time,
        room: l.room,
        batch: l.batch,
        isCancelled: l.is_cancelled,
        myStatus: statusMap.get(l.id) || null,
      }
    })
  }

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

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                Attendance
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
              {cls.name}
              {membership.batch
                ? ` · ${membership.batch}`
                : needsBatch
                ? ' · Batch not selected'
                : ' · All batches'}
            </p>
          </div>
        </div>

        {needsBatch ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                Select your lab batch first
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                You need to choose your batch before marking attendance so only
                your labs and tutorials are counted.
              </p>
            </div>
            <div className="flex justify-center">
              <BatchSelector
                classId={classId}
                currentBatch={null}
                availableBatches={availableBatches}
              />
            </div>
          </div>
        ) : (
          <AttendanceTracker
            classId={classId}
            selectedDate={selectedDate}
            isRep={false}
            mode="mark"
            lectures={lectures}
          />
        )}
      </main>
    </div>
  )
}