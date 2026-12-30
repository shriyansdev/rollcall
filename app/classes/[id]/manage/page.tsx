import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { ArrowLeft, Shield } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { CopyInviteCode } from '@/components/CopyInviteCode'
import { TimetableImporter } from '@/components/TimetableImporter'
import { TimetableManager } from '@/components/TimetableManager'
import { AddExtraLecture } from '@/components/AddExtraLecture'
import {
  AttendanceTracker,
  type LectureItem,
} from '@/components/AttendanceTracker'
import {
  PendingRequestsButton,
  type PendingRequestItem,
} from '@/components/PendingRequestsButton'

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

  // Fetch subjects, all timetable slots, and pending student change requests
  const [
    { data: subjects },
    { data: slots },
    { data: pendingRows, error: pendingError },
  ] = await Promise.all([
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
    supabase
      .from('change_requests')
      .select(`
        id,
        type,
        lecture_date,
        start_time,
        end_time,
        room,
        batch,
        note,
        profiles:requested_by ( full_name ),
        subjects ( name, short_name ),
        lectures ( start_time, end_time, room, batch, subjects ( name, short_name ) )
      `)
      .eq('class_id', classId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  ])

  if (pendingError) {
    console.error('Failed to fetch pending requests:', pendingError.message)
  }

  const normalizedSlots = (slots || []).map((s: any) => ({
    ...s,
    subjects: Array.isArray(s.subjects) ? s.subjects[0] : s.subjects,
  }))

  const pendingRequests: PendingRequestItem[] = (pendingRows || []).map(
    (r: any) => {
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles
      const directSub = Array.isArray(r.subjects) ? r.subjects[0] : r.subjects
      const lec = Array.isArray(r.lectures) ? r.lectures[0] : r.lectures
      const lecSub = lec
        ? Array.isArray(lec.subjects)
          ? lec.subjects[0]
          : lec.subjects
        : null

      return {
        id: r.id,
        type: r.type,
        requesterName: prof?.full_name?.trim() || 'Student',
        subjectName:
          directSub?.short_name ||
          directSub?.name ||
          lecSub?.short_name ||
          lecSub?.name ||
          'Lecture',
        lectureDate: r.lecture_date,
        startTime: r.start_time || lec?.start_time || null,
        endTime: r.end_time || lec?.end_time || null,
        room: r.room || lec?.room || null,
        batch: r.batch || lec?.batch || null,
        note: r.note,
      }
    }
  )

  // Auto-generate lectures for selected date without duplicating orphaned/recreated slots
  const dayOfWeek = getIsoDayOfWeek(selectedDate)
  const daySlots = normalizedSlots.filter((s) => s.day_of_week === dayOfWeek)

  if (daySlots.length > 0) {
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
      (existingLectures || []).map((l) => l.timetable_slot_id).filter(Boolean)
    )

    const missingSlots = daySlots.filter(
      (s) =>
        !existingSlotIds.has(s.id) &&
        !existingKeys.has(`${s.subject_id}|${s.start_time}|${s.batch || ''}`)
    )

    if (missingSlots.length > 0) {
      await supabase.from('lectures').upsert(
        missingSlots.map((s) => ({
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
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link
            href={`/classes/${classId}`}
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] active:scale-[0.97] transition-all touch-manipulation"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {cls.name}
          </Link>
          <div className="flex items-center gap-2">
            <PendingRequestsButton
              classId={classId}
              requests={pendingRequests}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-5 py-9 flex-1 space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-5 pb-6 border-b border-[var(--line)]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--muted)] mb-2">
              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                <Shield className="h-3 w-3" /> CR
              </span>
              <span>·</span>
              <span>{cls.name}</span>
              <span>·</span>
              <span>Sem {cls.semester}</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">
              CR Panel
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              Manage invite codes, holidays, one-off extra lectures, cancellations, and the timetable.
            </p>
          </div>

          {cls.invite_code && (
            <div className="surface-card rounded-xl px-4 py-2.5 flex flex-col items-end gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                Invite code
              </span>
              <CopyInviteCode
                code={cls.invite_code}
                className="text-sm tracking-[0.22em]"
              />
            </div>
          )}
        </div>

        {/* Section 01: Holidays, Extra & Cancelled Lectures */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] text-[var(--muted)]">
                01
              </span>
              <h2 className="text-lg font-semibold tracking-[-0.02em]">
                Holidays, extra &amp; cancelled lectures
              </h2>
            </div>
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

        {/* Section 02: Timetable Import & Editing */}
        <section className="space-y-4 pt-6 border-t border-[var(--line)]">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] text-[var(--muted)]">
              02
            </span>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              Timetable &amp; subjects
            </h2>
          </div>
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