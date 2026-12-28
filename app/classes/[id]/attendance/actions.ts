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

  // Block marking attendance for future dates (IST)
  const { data: lecture, error: lecErr } = await supabase
    .from('lectures')
    .select('lecture_date')
    .eq('id', lectureId)
    .eq('class_id', classId)
    .single()

  if (lecErr || !lecture) {
    return { error: 'Lecture not found.' }
  }

  if (lecture.lecture_date > getTodayIST()) {
    return { error: 'You cannot mark attendance for future dates.' }
  }

  // Enforce batch selection for everyone (Students & CRs) if this class uses batches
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
  const { error } = await supabase
    .from('lectures')
    .update({ is_cancelled: isCancelled })
    .eq('id', lectureId)
    .eq('class_id', classId)

  if (error) return { error: error.message }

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
  const { error } = await supabase
    .from('lectures')
    .update({ is_cancelled: isCancelled })
    .eq('class_id', classId)
    .eq('lecture_date', lectureDate)

  if (error) return { error: error.message }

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

  // Enforce batch selection if this class uses batches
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

  // Only allow valid, non-cancelled lectures up to today (IST)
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
    .filter((l) => !l.is_cancelled && l.lecture_date <= todayIST)
    .map((l) => l.id)

  if (allowedIds.length === 0) {
    return { error: 'No markable lectures found for this date.' }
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

  // Verify CR / rep membership for this class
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

  const { error } = await supabase.from('lectures').insert({
    class_id: classId,
    subject_id: input.subjectId,
    lecture_date: input.lectureDate,
    start_time: input.startTime,
    end_time: input.endTime,
    room: input.room?.trim() || null,
    batch: normalizeBatch(input.batch),
    is_cancelled: false,
  })

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath(`/classes/${classId}/leaderboard`)
  revalidatePath('/dashboard')
  return { success: true }
}