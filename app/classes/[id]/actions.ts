'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

function normalizeBatch(input: string | null | undefined): string | null {
  if (!input) return null
  const trimmed = input.trim()
  if (!trimmed) return null

  // "1" or "2" -> "Batch 1" or "Batch 2"
  if (/^\d+$/.test(trimmed)) {
    return `Batch ${trimmed}`
  }

  // "batch 1", "BATCH  2", "b1", "b 2" -> "Batch 1" / "Batch 2"
  const match = trimmed.match(/^(?:batch|b)\s*(\d+)$/i)
  if (match) {
    return `Batch ${match[1]}`
  }

  return trimmed
}

export async function addSubject(classId: string, formData: FormData) {
  const supabase = await createClient()
  const name = String(formData.get('name') || '').trim()
  const shortName = String(formData.get('shortName') || '').trim()
  const type = String(formData.get('type') || 'lecture')

  if (!name) return { error: 'Subject name is required.' }

  const { error } = await supabase.from('subjects').insert({
    class_id: classId,
    name,
    short_name: shortName || null,
    type,
  })

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}

export async function deleteSubject(classId: string, subjectId: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('subjects')
    .delete()
    .eq('id', subjectId)
    .eq('class_id', classId)

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}

export async function addTimetableSlot(classId: string, formData: FormData) {
  const supabase = await createClient()
  const subjectId = String(formData.get('subjectId') || '')
  const dayOfWeek = Number(formData.get('dayOfWeek') || 1)
  const startTime = String(formData.get('startTime') || '')
  const endTime = String(formData.get('endTime') || '')
  const room = String(formData.get('room') || '').trim()
  const batch = normalizeBatch(String(formData.get('batch') || ''))

  if (!subjectId || !startTime || !endTime) {
    return { error: 'Subject, start time, and end time are required.' }
  }
  if (endTime <= startTime) {
    return { error: 'End time must be after start time.' }
  }

  const { error } = await supabase.from('timetable_slots').insert({
    class_id: classId,
    subject_id: subjectId,
    day_of_week: dayOfWeek,
    start_time: startTime,
    end_time: endTime,
    room: room || null,
    batch,
  })

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}

export async function deleteTimetableSlot(classId: string, slotId: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('timetable_slots')
    .delete()
    .eq('id', slotId)
    .eq('class_id', classId)

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true }
}

export async function updateTimetableSlot(
  classId: string,
  slotId: string,
  data: {
    subjectId: string
    room: string | null
    batch: string | null
    startTime: string
    endTime: string
  }
) {
  const supabase = await createClient()

  if (!data.subjectId || !data.startTime || !data.endTime) {
    return { error: 'Subject, start time, and end time are required.' }
  }
  if (data.endTime <= data.startTime) {
    return { error: 'End time must be after start time.' }
  }

  const { error } = await supabase
    .from('timetable_slots')
    .update({
      subject_id: data.subjectId,
      room: data.room?.trim() || null,
      batch: normalizeBatch(data.batch),
      start_time: data.startTime,
      end_time: data.endTime,
    })
    .eq('id', slotId)
    .eq('class_id', classId)

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  revalidatePath(`/classes/${classId}/attendance`)
  return { success: true }
}

export type ImportedSlot = {
  subject: string
  type: 'lecture' | 'lab' | 'tutorial'
  day_of_week: number // 1 = Mon ... 6 = Sat
  start_time: string  // "HH:MM" (24-hour)
  end_time: string    // "HH:MM" (24-hour)
  room?: string | null
  batch?: string | null
}

export async function importTimetableBulk(classId: string, slots: ImportedSlot[]) {
  const supabase = await createClient()

  if (!slots || slots.length === 0) {
    return { error: 'No slots to import.' }
  }

  // 1. Fetch existing subjects for this class so we don't duplicate them
  const { data: existingSubjects, error: subFetchErr } = await supabase
    .from('subjects')
    .select('id, name, type')
    .eq('class_id', classId)

  if (subFetchErr) return { error: subFetchErr.message }

  const subjectMap = new Map<string, string>()
  for (const s of existingSubjects || []) {
    subjectMap.set(`${s.name.toLowerCase()}__${s.type}`, s.id)
  }

  // 2. Insert any new subjects first
  const toCreate: { class_id: string; name: string; short_name: string; type: string }[] = []
  const seenNew = new Set<string>()

  for (const slot of slots) {
    const cleanName = slot.subject.trim()
    const cleanType = ['lecture', 'lab', 'tutorial'].includes(slot.type) ? slot.type : 'lecture'
    const key = `${cleanName.toLowerCase()}__${cleanType}`
    if (!subjectMap.has(key) && !seenNew.has(key)) {
      seenNew.add(key)
      toCreate.push({
        class_id: classId,
        name: cleanName,
        short_name: cleanName,
        type: cleanType,
      })
    }
  }

  if (toCreate.length > 0) {
    const { data: inserted, error: insertSubErr } = await supabase
      .from('subjects')
      .insert(toCreate)
      .select('id, name, type')

    if (insertSubErr) return { error: insertSubErr.message }
    for (const s of inserted || []) {
      subjectMap.set(`${s.name.toLowerCase()}__${s.type}`, s.id)
    }
  }

  // 3. Build timetable_slots rows and insert them
  const slotRows = slots.map((slot) => {
    const cleanName = slot.subject.trim()
    const cleanType = ['lecture', 'lab', 'tutorial'].includes(slot.type) ? slot.type : 'lecture'
    const subjectId = subjectMap.get(`${cleanName.toLowerCase()}__${cleanType}`)!
    return {
      class_id: classId,
      subject_id: subjectId,
      day_of_week: slot.day_of_week,
      start_time: slot.start_time,
      end_time: slot.end_time,
      room: slot.room?.trim() || null,
      batch: normalizeBatch(slot.batch),
    }
  })

  const { error: slotErr } = await supabase.from('timetable_slots').insert(slotRows)
  if (slotErr) return { error: slotErr.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/manage`)
  return { success: true, count: slotRows.length }
}

export async function updateMyBatch(classId: string, batch: string | null) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('class_members')
    .update({ batch: normalizeBatch(batch) })
    .eq('class_id', classId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}`)
  revalidatePath(`/classes/${classId}/attendance`)
  revalidatePath(`/classes/${classId}/summary`)
  revalidatePath('/dashboard')
  return { success: true }
}

export async function toggleLeaderboardOptIn(classId: string, optIn: boolean) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('class_members')
    .update({ show_on_leaderboard: optIn })
    .eq('class_id', classId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  revalidatePath(`/classes/${classId}/leaderboard`)
  return { success: true }
}