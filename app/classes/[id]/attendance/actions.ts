'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function normalizeBatch(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  if (/^\d+$/.test(trimmed)) return `Batch ${trimmed}`
  const match = /^batch\s*(\d+)$/i.exec(trimmed)
  if (match) return `Batch ${match[1]}`
  return trimmed
}

function formatShortDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

function formatTime12(t: string | null | undefined) {
  if (!t) return ''
  const [hh, mm] = t.slice(0, 5).split(':').map(Number)
  const period = hh >= 12 ? 'PM' : 'AM'
  const hour12 = hh % 12 || 12
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`
}

type NotificationRow = {
  user_id: string
  class_id: string
  type: 'cancelled' | 'extra' | 'holiday' | 'request_approved' | 'request_rejected'
  title: string
  body?: string | null
  href?: string | null
}

async function insertNotifications(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: NotificationRow[],
  context: string
) {
  if (rows.length === 0) return

  const payload = rows.map((r) => ({
    user_id: r.user_id,
    class_id: r.class_id,
    type: r.type,
    title: r.title,
    body: r.body || null,
    href: r.href || null,
  }))

  const { error } = await supabase.from('notifications').insert(payload)
  if (error) {
    console.error(`[notifications:${context}] insert failed:`, error.message, {
      code: error.code,
      details: error.details,
      count: payload.length,
    })
  }
}

async function notifyClassMembers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  classId: string,
  actorId: string | undefined,
  payload: {
    type: 'cancelled' | 'extra' | 'holiday'
    title: string
    body?: string | null
    href?: string | null
  }
) {
  const { data: members, error: memErr } = await supabase
    .from('class_members')
    .select('user_id')
    .eq('class_id', classId)

  if (memErr) {
    console.error('[notifications:notifyClassMembers] member fetch failed:', memErr.message)
    return
  }

  if (!members || members.length === 0) return

  const rows: NotificationRow[] = members
    .filter((m) => m.user_id !== actorId)
    .map((m) => ({
      user_id: m.user_id,
      class_id: classId,
      type: payload.type,
      title: payload.title,
      body: payload.body || null,
      href: payload.href || null,
    }))

  await insertNotifications(supabase, rows, 'notifyClassMembers')
}

export async function markAttendance(
  classId: string,
  lectureId: string,
  status: 'present' | 'absent' | null
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { data: lecture, error: lecErr } = await supabase
    .from('lectures')
    .select('lecture_date, classes ( semester_start_date )')
    .eq('id', lectureId)
    .eq('class_id', classId)
    .single()

  if (lecErr || !lecture) {
    return { error: 'Lecture not found.' }
  }

  const cls = Array.isArray(lecture.classes)
    ? lecture.classes[0]
    : lecture.classes
  const semStart: string | null = (cls as any)?.semester_start_date || null

  if (semStart && lecture.lecture_date < semStart) {
    return {
      error: `Attendance cannot be marked before the semester start date (${formatShortDate(semStart)}).`,
    }
  }

  if (lecture.lecture_date > getTodayIST()) {
    return { error: 'You cannot mark attendance for future dates.' }
  }

  const [{ data: member }, { count: batchSlotCount }] = await Promise.all([
    supabase
      .from('class_members')
      .select('batch')
      .eq('class_id', classId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('timetable_slots')
      .select('id', { count: 'exact', head: true })
      .eq('class_id', classId)
      .not('batch', 'is', null),
  ])

  if ((batchSlotCount || 0) > 0 && !member?.batch) {
    return { error: 'Please select your lab batch before marking attendance.' }
  }

  if (status === null) {
    const { error } = await supabase
      .from('attendance')
      .delete()
      .eq('lecture_id', lectureId)
      .eq('user_id', user.id)

    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from('attendance').upsert(
      {
        lecture_id: lectureId,
        user_id: user.id,
        status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'lecture_id,user_id' }
    )

    if (error) return { error: error.message }
  }

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}

export async function toggleLectureCancelled(
  classId: string,
  lectureId: string,
  isCancelled: boolean
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: lec } = await supabase
    .from('lectures')
    .select('lecture_date, start_time, subjects ( name, short_name )')
    .eq('id', lectureId)
    .eq('class_id', classId)
    .maybeSingle()

  const { error } = await supabase
    .from('lectures')
    .update({ is_cancelled: isCancelled })
    .eq('id', lectureId)
    .eq('class_id', classId)

  if (error) return { error: error.message }

  if (isCancelled && lec) {
    const sub = Array.isArray(lec.subjects) ? lec.subjects[0] : lec.subjects
    const name = sub?.short_name || sub?.name || 'Lecture'
    await notifyClassMembers(supabase, classId, user?.id, {
      type: 'cancelled',
      title: `${name} cancelled`,
      body: `${formatShortDate(lec.lecture_date)} · ${formatTime12(lec.start_time)}`,
      href: `/classes/${classId}/attendance?date=${lec.lecture_date}`,
    })
  }

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}

export async function setDayCancelled(
  classId: string,
  lectureDate: string,
  isCancelled: boolean
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('lectures')
    .update({ is_cancelled: isCancelled })
    .eq('class_id', classId)
    .eq('lecture_date', lectureDate)

  if (error) return { error: error.message }

  if (isCancelled) {
    await notifyClassMembers(supabase, classId, user?.id, {
      type: 'holiday',
      title: `Holiday on ${formatShortDate(lectureDate)}`,
      body: 'All lectures for this day have been cancelled.',
      href: `/classes/${classId}/attendance?date=${lectureDate}`,
    })
  }

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}

async function markAllStatus(
  classId: string,
  lectureIds: string[],
  status: 'present' | 'absent'
) {
  if (lectureIds.length === 0) return { success: true, count: 0 }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const [{ data: member }, { count: batchSlotCount }, { data: cls }] =
    await Promise.all([
      supabase
        .from('class_members')
        .select('batch')
        .eq('class_id', classId)
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('timetable_slots')
        .select('id', { count: 'exact', head: true })
        .eq('class_id', classId)
        .not('batch', 'is', null),
      supabase
        .from('classes')
        .select('semester_start_date')
        .eq('id', classId)
        .single(),
    ])

  if ((batchSlotCount || 0) > 0 && !member?.batch) {
    return { error: 'Please select your lab batch before marking attendance.' }
  }

  const semStart: string | null = cls?.semester_start_date || null
  const todayIST = getTodayIST()
  const { data: validLectures, error: lecErr } = await supabase
    .from('lectures')
    .select('id, lecture_date, is_cancelled')
    .eq('class_id', classId)
    .in('id', lectureIds)

  if (lecErr || !validLectures) {
    return { error: 'Could not verify lectures.' }
  }

  const allowedIds = validLectures
    .filter(
      (l) =>
        !l.is_cancelled &&
        l.lecture_date <= todayIST &&
        (!semStart || l.lecture_date >= semStart)
    )
    .map((l) => l.id)

  if (allowedIds.length === 0) {
    return {
      error: semStart
        ? `No markable lectures found for this date (semester starts ${formatShortDate(semStart)}).`
        : 'No markable lectures found for this date.',
    }
  }

  const now = new Date().toISOString()
  const rows = allowedIds.map((lectureId) => ({
    lecture_id: lectureId,
    user_id: user.id,
    status,
    updated_at: now,
  }))

  const { error } = await supabase
    .from('attendance')
    .upsert(rows, { onConflict: 'lecture_id,user_id' })

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true, count: allowedIds.length }
}

export async function markAllPresent(classId: string, lectureIds: string[]) {
  return markAllStatus(classId, lectureIds, 'present')
}

export async function markAllAbsent(classId: string, lectureIds: string[]) {
  return markAllStatus(classId, lectureIds, 'absent')
}

export async function addExtraLecture(
  classId: string,
  input: {
    subjectId: string
    lectureDate: string
    startTime: string
    endTime: string
    room?: string | null
    batch?: string | null
  }
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { data: member } = await supabase
    .from('class_members')
    .select('role')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (member?.role !== 'rep') {
    return { error: 'Only CRs can add extra lectures.' }
  }

  if (
    !input.subjectId ||
    !input.lectureDate ||
    !input.startTime ||
    !input.endTime
  ) {
    return { error: 'Subject, date, start time, and end time are required.' }
  }

  const normalizedBatch = normalizeBatch(input.batch)

  const { error } = await supabase.from('lectures').insert({
    class_id: classId,
    subject_id: input.subjectId,
    lecture_date: input.lectureDate,
    start_time: input.startTime,
    end_time: input.endTime,
    room: input.room?.trim() || null,
    batch: normalizedBatch,
    is_cancelled: false,
  })

  if (error) return { error: error.message }

  const { data: sub } = await supabase
    .from('subjects')
    .select('name, short_name')
    .eq('id', input.subjectId)
    .maybeSingle()

  const subjectLabel = sub?.short_name || sub?.name || 'Lecture'
  await notifyClassMembers(supabase, classId, user.id, {
    type: 'extra',
    title: `Extra ${subjectLabel} lecture`,
    body: `${formatShortDate(input.lectureDate)} · ${formatTime12(input.startTime)}${normalizedBatch ? ` · ${normalizedBatch}` : ''}`,
    href: `/classes/${classId}/attendance?date=${input.lectureDate}`,
  })

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}

export async function submitChangeRequest(
  classId: string,
  input:
    | {
        type: 'cancel'
        lectureId: string
        lectureDate: string
        note?: string
      }
    | {
        type: 'extra'
        subjectId: string
        lectureDate: string
        startTime: string
        endTime: string
        room?: string
        batch?: string
        note?: string
      }
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { data: member } = await supabase
    .from('class_members')
    .select('role')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!member) return { error: 'Not a member of this class.' }

  const { count: pendingCount } = await supabase
    .from('change_requests')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', classId)
    .eq('requested_by', user.id)
    .eq('status', 'pending')

  if ((pendingCount || 0) >= 3) {
    return {
      error:
        'You already have 3 pending requests. Wait for your CR to review them.',
    }
  }

  if (input.type === 'cancel') {
    if (!input.lectureId || !input.lectureDate) {
      return { error: 'Please select a lecture to report.' }
    }

    const { error } = await supabase.from('change_requests').insert({
      class_id: classId,
      requested_by: user.id,
      type: 'cancel',
      lecture_id: input.lectureId,
      lecture_date: input.lectureDate,
      note: input.note?.trim() || null,
      status: 'pending',
    })

    if (error) return { error: error.message }
  } else {
    if (
      !input.subjectId ||
      !input.lectureDate ||
      !input.startTime ||
      !input.endTime
    ) {
      return { error: 'Subject, date, start time, and end time are required.' }
    }

    const { error } = await supabase.from('change_requests').insert({
      class_id: classId,
      requested_by: user.id,
      type: 'extra',
      subject_id: input.subjectId,
      lecture_date: input.lectureDate,
      start_time: input.startTime,
      end_time: input.endTime,
      room: input.room?.trim() || null,
      batch: normalizeBatch(input.batch),
      note: input.note?.trim() || null,
      status: 'pending',
    })

    if (error) return { error: error.message }
  }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}

export async function approveChangeRequest(classId: string, requestId: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { data: member } = await supabase
    .from('class_members')
    .select('role')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (member?.role !== 'rep') {
    return { error: 'Only CRs can approve requests.' }
  }

  const { data: req, error: reqErr } = await supabase
    .from('change_requests')
    .select('*')
    .eq('id', requestId)
    .eq('class_id', classId)
    .eq('status', 'pending')
    .maybeSingle()

  if (reqErr || !req) {
    return { error: 'Request not found or already reviewed.' }
  }

  let subjectLabel = 'Lecture'

  if (req.type === 'cancel') {
    if (!req.lecture_id) return { error: 'Invalid cancellation request.' }
    const { data: lec } = await supabase
      .from('lectures')
      .select('subjects ( name, short_name )')
      .eq('id', req.lecture_id)
      .maybeSingle()

    const sub = Array.isArray(lec?.subjects) ? lec?.subjects[0] : lec?.subjects
    subjectLabel = sub?.short_name || sub?.name || 'Lecture'

    const { error: updErr } = await supabase
      .from('lectures')
      .update({ is_cancelled: true })
      .eq('id', req.lecture_id)
      .eq('class_id', classId)

    if (updErr) return { error: updErr.message }
  } else {
    const { data: sub } = await supabase
      .from('subjects')
      .select('name, short_name')
      .eq('id', req.subject_id)
      .maybeSingle()

    subjectLabel = sub?.short_name || sub?.name || 'Lecture'

    const { error: insErr } = await supabase.from('lectures').insert({
      class_id: classId,
      subject_id: req.subject_id,
      lecture_date: req.lecture_date,
      start_time: req.start_time,
      end_time: req.end_time,
      room: req.room,
      batch: req.batch,
      is_cancelled: false,
    })

    if (insErr) return { error: insErr.message }
  }

  const { error: markErr } = await supabase
    .from('change_requests')
    .update({
      status: 'approved',
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', requestId)

  if (markErr) return { error: markErr.message }

  // Notify the requester
  await insertNotifications(
    supabase,
    [
      {
        user_id: req.requested_by,
        class_id: classId,
        type: 'request_approved',
        title: 'Request approved',
        body: `${req.type === 'cancel' ? 'Cancellation' : 'Extra lecture'} for ${subjectLabel} on ${formatShortDate(req.lecture_date)}.`,
        href: `/classes/${classId}/attendance?date=${req.lecture_date}`,
      },
    ],
    'approveChangeRequest:requester'
  )

  // Broadcast to the rest of the class
  await notifyClassMembers(supabase, classId, req.requested_by, {
    type: req.type === 'cancel' ? 'cancelled' : 'extra',
    title:
      req.type === 'cancel'
        ? `${subjectLabel} cancelled`
        : `Extra ${subjectLabel} lecture`,
    body: `${formatShortDate(req.lecture_date)}${req.start_time ? ` · ${formatTime12(req.start_time)}` : ''}`,
    href: `/classes/${classId}/attendance?date=${req.lecture_date}`,
  })

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}

export async function rejectChangeRequest(classId: string, requestId: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { data: member } = await supabase
    .from('class_members')
    .select('role')
    .eq('class_id', classId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (member?.role !== 'rep') {
    return { error: 'Only CRs can reject requests.' }
  }

  const { data: req } = await supabase
    .from('change_requests')
    .select('requested_by, type, lecture_date')
    .eq('id', requestId)
    .eq('class_id', classId)
    .eq('status', 'pending')
    .maybeSingle()

  const { error } = await supabase
    .from('change_requests')
    .update({
      status: 'rejected',
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', requestId)
    .eq('class_id', classId)
    .eq('status', 'pending')

  if (error) return { error: error.message }

  if (req) {
    await insertNotifications(
      supabase,
      [
        {
          user_id: req.requested_by,
          class_id: classId,
          type: 'request_rejected',
          title: 'Request rejected',
          body: `Your ${req.type === 'cancel' ? 'cancellation' : 'extra lecture'} request for ${formatShortDate(req.lecture_date)} was declined.`,
          href: `/classes/${classId}/attendance?date=${req.lecture_date}`,
        },
      ],
      'rejectChangeRequest:requester'
    )
  }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}