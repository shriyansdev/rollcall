import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Shield, GraduationCap } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BatchSelector } from '@/components/BatchSelector'
import { SuggestChangeButton } from '@/components/SuggestChangeButton'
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

function formatShortDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)))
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

  // 1. Verify membership, batch & semester start date
  const { data: membership } = await supabase
    .from('class_members')
    .select('role, batch, classes ( id, name, semester_start_date )')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership) redirect('/dashboard')

  const cls = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes
  if (!cls) redirect('/dashboard')

  const isRep = membership.role === 'rep'
  const semesterStartDate: string | null = cls.semester_start_date || null
  const isBeforeSemesterStart =
    Boolean(semesterStartDate) && selectedDate < semesterStartDate!

  // 2. Check if this class uses batches and enforce selection
  const [{ data: batchRows }, { data: subjects }] = await Promise.all([
    supabase
      .from('timetable_slots')
      .select('batch')
      .eq('class_id', classId)
      .not('batch', 'is', null),
    supabase
      .from('subjects')
      .select('id, name, short_name, type')
      .eq('class_id', classId)
      .order('name'),
  ])

  const availableBatches = Array.from(
    new Set(
      (batchRows || [])
        .map((r) => r.batch)
        .filter((b): b is string => Boolean(b))
    )
  ).sort()

  const needsBatch = availableBatches.length > 0 && !membership.batch

  let lectures: LectureItem[] = []

  if (!needsBatch && !isBeforeSemesterStart) {
    const dayOfWeek = getIsoDayOfWeek(selectedDate)

    // 3. Auto-generate lectures for this date from timetable_slots if missing
    const { data: daySlots } = await supabase
      .from('timetable_slots')
      .select('id, subject_id, start_time, end_time, room, batch')
      .eq('class_id', classId)
      .eq('day_of_week', dayOfWeek)

    if (daySlots && daySlots.length > 0) {
      const { data: existingLectures } = await supabase
        .from('lectures')
        .select('timetable_slot_id, subject_id, start_time, batch')
        .eq('class_id', classId)
        .eq('lecture_date', selectedDate)

      const existingKeys = new Set(
        (existingLectures || []).map(
          (l) => `${l.subject_id}|${l.start_time}|${l.batch || ''}`
        )
      )
      const existingSlotIds = new Set(
        (existingLectures || [])
          .map((l) => l.timetable_slot_id)
          .filter(Boolean)
      )

      const missingSlots = daySlots.filter(
        (s) =>
          !existingSlotIds.has(s.id) &&
          !existingKeys.has(`${s.subject_id}|${s.start_time}|${s.batch || ''}`)
      )

      if (missingSlots.length > 0) {
        const rows = missingSlots.map((s) => ({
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
          <div className="flex items-center gap-2">
            {!isRep && !needsBatch && !isBeforeSemesterStart && (
              <SuggestChangeButton
                classId={classId}
                selectedDate={selectedDate}
                lectures={lectures}
                subjects={subjects || []}
              />
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-5 py-9 flex-1">
        <div className="pb-6 mb-7 border-b border-[var(--line)]">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--muted)] mb-2">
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
            <span>{cls.name}</span>
            <span>·</span>
            <span>
              {membership.batch
                ? membership.batch
                : needsBatch
                  ? 'Batch not selected'
                  : 'All batches'}
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em]">
            Attendance
          </h1>
          {semesterStartDate && (
            <p className="text-xs text-[var(--muted)] mt-1">
              Semester starts {formatShortDate(semesterStartDate)}.
            </p>
          )}
        </div>

        {needsBatch ? (
          <div className="surface-card rounded-2xl p-8 text-center space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Select your lab batch first
              </h2>
              <p className="text-sm text-[var(--muted)]">
                Choose your batch before marking attendance so only your labs
                and tutorials are counted.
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
          <>
            {isBeforeSemesterStart && (
              <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                Attendance is locked before{' '}
                <strong>{formatShortDate(semesterStartDate!)}</strong> (semester
                start date).
              </div>
            )}
            <AttendanceTracker
              classId={classId}
              selectedDate={selectedDate}
              isRep={false}
              mode="mark"
              lectures={lectures}
              semesterStartDate={semesterStartDate}
            />
          </>
        )}
      </main>
    </div>
  )
}