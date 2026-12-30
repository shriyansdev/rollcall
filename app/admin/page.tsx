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
          'id, name, department, semester, academic_year, semester_start_date, invite_code, colleges ( name )'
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
      semesterStartDate: cls.semester_start_date || null,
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

  const totalMembers = (members || []).length

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line)] rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-blue-600 dark:text-blue-400">
              <Shield className="h-3.5 w-3.5" />
              Admin
            </div>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-5 py-9 flex-1 space-y-7">
        {/* Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[var(--line)]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)] mb-2 tabular">
              {adminClasses.length}{' '}
              {adminClasses.length === 1 ? 'class' : 'classes'} · {totalMembers}{' '}
              {totalMembers === 1 ? 'member' : 'members'}
            </p>
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">
              Admin panel
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              Create classes, view joined students, and assign or remove CR access.
            </p>
          </div>
        </div>

        <AdminPanel classes={adminClasses} />
      </main>
    </div>
  )
}