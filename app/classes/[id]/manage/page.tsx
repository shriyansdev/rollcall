import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Shield } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { TimetableImporter } from '@/components/TimetableImporter'
import { TimetableManager } from '@/components/TimetableManager'
import { AddExtraLecture } from '@/components/AddExtraLecture'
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
  const day = new Date(y, m - 1, d).getDay()
  return day === 0 ? 7 : day
}

export default async function ManageClassPage({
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

  // Verify the user is a CR for this class
  const { data: membership } = await supabase
    .from('class_members')
    .select(
      'role, classes ( id, name, department, semester, academic_year, invite_code )'
    )
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership || membership.role !== 'rep') {
    redirect(`/classes/${classId}`)
  }

  const cls = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes
  if (!cls) redirect('/dashboard')

  // Fetch subjects & all timetable slots (unfiltered for CR management)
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

  // Auto-generate lectures for selected date so CR can cancel/mark holiday
  const dayOfWeek = getIsoDayOfWeek(selectedDate)
  const daySlots = normalizedSlots.filter((s) => s.day_of_week === dayOfWeek)

  if (daySlots.length > 0) {
    await supabase.from('lectures').upsert(
      daySlots.map((s) => ({
        class_id: classId,
        subject_id: s.subject_id,
        timetable_slot_id: s.id,
        lecture_date: selectedDate,
        start_time: s.start_time,
        end_time: s.end_time,
        room: s.room,
        batch: s.batch,
      })),
      { onConflict: 'timetable_slot_id,lecture_date', ignoreDuplicates: true }
    )
  }

  const { data: lecturesData } = await supabase
    .from('lectures')
    .select(
      'id, start_time, end_time, room, batch, is_cancelled, subjects ( name, short_name, type )'
    )
    .eq('class_id', classId)
    .eq('lecture_date', selectedDate)
    .order('start_time', { ascending: true })

  const lectures: LectureItem[] = (lecturesData || []).map((l: any) => {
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
      myStatus: null,
    }
  })

  return (
    <div className="min-h-screen text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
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

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                CR Panel
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                <Shield className="h-3 w-3" /> {cls.name}
              </span>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Manage invite codes, holidays, extra or cancelled lectures, and the class timetable.
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-right">
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
              Class invite code
            </span>
            <code className="text-base font-semibold tracking-widest">
              {cls.invite_code}
            </code>
          </div>
        </div>

        {/* Section 1: Holidays, Extra & Cancelled Lectures */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Holidays, extra & cancelled lectures
            </h2>
            <AddExtraLecture
              classId={classId}
              selectedDate={selectedDate}
              subjects={subjects || []}
            />
          </div>
          <AttendanceTracker
            classId={classId}
            selectedDate={selectedDate}
            isRep={true}
            mode="manage"
            lectures={lectures}
          />
        </section>

        {/* Section 2: Timetable Import & Editing */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            Timetable & subjects
          </h2>
          <TimetableImporter classId={classId} />
          <TimetableManager
            classId={classId}
            isRep={true}
            subjects={subjects || []}
            slots={normalizedSlots}
          />
        </section>
      </main>
    </div>
  )
}