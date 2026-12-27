'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

export async function createClass(formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const collegeName = String(formData.get('collegeName') || '').trim()
  const className = String(formData.get('className') || '').trim()
  const department = String(formData.get('department') || '').trim()
  const semester = Number(formData.get('semester') || 1)
  const academicYear = String(formData.get('academicYear') || '2026-27').trim()

  if (!collegeName || !className) {
    return { error: 'College name and class name are required.' }
  }

  // 1. Reuse existing college (case-insensitive) or create a new one
  const { data: existingCollege } = await supabase
    .from('colleges')
    .select('id')
    .ilike('name', collegeName)
    .maybeSingle()

  let collegeId = existingCollege?.id

  if (!collegeId) {
    const { data: newCollege, error: collegeErr } = await supabase
      .from('colleges')
      .insert({ name: collegeName })
      .select('id')
      .single()

    if (collegeErr || !newCollege) {
      return { error: collegeErr?.message || 'Failed to create college.' }
    }
    collegeId = newCollege.id
  }

  // 2. Create the class (invite_code auto-generates in Postgres)
  const { data: newClass, error: classErr } = await supabase
    .from('classes')
    .insert({
      college_id: collegeId,
      name: className,
      department: department || null,
      semester,
      academic_year: academicYear,
      created_by: user.id,
    })
    .select('id, invite_code')
    .single()

  if (classErr || !newClass) {
    return { error: classErr?.message || 'Failed to create class.' }
  }

  // 3. Add creator as Class Representative ('rep')
  const { error: memberErr } = await supabase.from('class_members').insert({
    class_id: newClass.id,
    user_id: user.id,
    role: 'rep',
  })

  if (memberErr) {
    return { error: memberErr.message }
  }

  revalidatePath('/dashboard')
  return { success: true, inviteCode: newClass.invite_code }
}

export async function joinClass(formData: FormData) {
  const supabase = await createClient()
  const inviteCode = String(formData.get('inviteCode') || '').trim()
  const batch = String(formData.get('batch') || '').trim()

  if (!inviteCode) {
    return { error: 'Please enter an invite code.' }
  }

  const { error } = await supabase.rpc('join_class_by_code', {
    target_code: inviteCode,
    target_batch: batch || null,
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/dashboard')
  return { success: true }
}