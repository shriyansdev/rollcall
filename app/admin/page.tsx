import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, Shield } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { ThemeToggle } from '@/components/ThemeToggle'
import { AdminPanel, type AdminClass } from '@/components/AdminPanel'

export default async function AdminPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (!profile?.is_admin) {
    redirect('/dashboard')
  }

  const [{ data: classes }, { data: members }, { data: profiles }] =
    await Promise.all([
      supabase
        .from('classes')
        .select(
          'id, name, department, semester, academic_year, invite_code, colleges ( name )'
        )
        .order('created_at', { ascending: false }),
      supabase.from('class_members').select('class_id, user_id, role, batch'),
      supabase.from('profiles').select('id, full_name'),
    ])

  const nameById = new Map<string, string>()
  for (const p of profiles || []) {
    nameById.set(p.id, p.full_name || 'Unnamed Student')
  }

  const adminClasses: AdminClass[] = (classes || []).map((cls: any) => {
    const college = Array.isArray(cls.colleges) ? cls.colleges[0] : cls.colleges
    return {
      id: cls.id,
      name: cls.name,
      collegeName: college?.name || null,
      department: cls.department,
      semester: cls.semester,
      academicYear: cls.academic_year,
      inviteCode: cls.invite_code,
      members: (members || [])
        .filter((m) => m.class_id === cls.id)
        .map((m) => ({
          userId: m.user_id,
          fullName: nameById.get(m.user_id) || 'Unnamed Student',
          role: m.role,
          batch: m.batch,
        })),
    }
  })

  return (
    <div className="min-h-screen text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.97] active:bg-zinc-200 dark:active:bg-zinc-700 transition-all touch-manipulation"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <div className="flex items-center gap-1.5 font-semibold tracking-tight text-sm">
              <Shield className="h-4 w-4 text-zinc-500" />
              Admin
            </div>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Admin panel</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Create classes, view joined students, and assign or remove CR access.
          </p>
        </div>

        <AdminPanel classes={adminClasses} />
      </main>
    </div>
  )
}