'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' as const, supabase: null, user: null }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (!profile?.is_admin) {
    return { error: 'Unauthorized: admin access required' as const, supabase: null, user: null }
  }

  return { error: null, supabase, user }
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export async function adminCreateClass(formData: FormData) {
  const { error: authError, supabase } = await requireAdmin()
  if (authError || !supabase) return { error: authError || 'Unauthorized' }

  const name = String(formData.get('className') || '').trim()
  const department = String(formData.get('department') || '').trim()
  const semester = Number(formData.get('semester') || 1)
  const academicYear = String(formData.get('academicYear') || '2026-27').trim()

  if (!name) return { error: 'Class name is required.' }

  const inviteCode = generateInviteCode()

  const { error } = await supabase.from('classes').insert({
    name,
    department: department || null,
    semester,
    academic_year: academicYear,
    invite_code: inviteCode,
  })

  if (error) return { error: error.message }

  revalidatePath('/admin')
  revalidatePath('/dashboard')
  return { inviteCode }
}

export async function toggleMemberRole(
  classId: string,
  userId: string,
  currentRole: string
) {
  const { error: authError, supabase } = await requireAdmin()
  if (authError || !supabase) return { error: authError || 'Unauthorized' }

  const newRole = currentRole === 'rep' ? 'student' : 'rep'

  const { error } = await supabase
    .from('class_members')
    .update({ role: newRole })
    .eq('class_id', classId)
    .eq('user_id', userId)

  if (error) return { error: error.message }

  revalidatePath('/admin')
  revalidatePath('/dashboard')
  return { newRole }
}