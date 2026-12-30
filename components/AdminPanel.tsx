'use client'

import { useRef, useState } from 'react'
import {
  PlusCircle,
  Shield,
  GraduationCap,
  Users,
  Loader2,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { adminCreateClass, toggleMemberRole } from '@/app/admin/actions'
import { TimetableImporter } from '@/components/TimetableImporter'

export type AdminMember = {
  userId: string
  fullName: string
  role: string
  batch: string | null
}

export type AdminClass = {
  id: string
  name: string
  collegeName?: string | null
  department: string | null
  semester: number
  academicYear: string
  semesterStartDate?: string | null
  inviteCode: string
  members: AdminMember[]
}

function formatShortDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function AdminPanel({ classes }: { classes: AdminClass[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createdCode, setCreatedCode] = useState<string | null>(null)
  const [createdClassId, setCreatedClassId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(
    classes[0]?.id ?? null
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [roleError, setRoleError] = useState<string | null>(null)

  async function createFromFormData(formData: FormData): Promise<string | null> {
    setCreating(true)
    setCreateError(null)
    setCreatedCode(null)
    try {
      const res = await adminCreateClass(formData)
      if (res?.error) {
        setCreateError(res.error)
        return null
      }
      if (res?.inviteCode) {
        setCreatedCode(res.inviteCode)
      }
      if (res?.classId) {
        setCreatedClassId(res.classId)
        return res.classId
      }
      return null
    } finally {
      setCreating(false)
    }
  }

  async function handleCreate(formData: FormData) {
    await createFromFormData(formData)
  }

  async function ensureClassForImport(): Promise<string | null> {
    if (createdClassId) return createdClassId
    const form = formRef.current
    if (!form) return null
    if (!form.reportValidity()) return null
    return createFromFormData(new FormData(form))
  }

  async function handleToggleRole(
    classId: string,
    userId: string,
    currentRole: string
  ) {
    const key = `${classId}:${userId}`
    setBusyKey(key)
    setRoleError(null)
    const res = await toggleMemberRole(classId, userId, currentRole)
    if (res?.error) setRoleError(res.error)
    setBusyKey(null)
  }

  async function copyCode(id: string, code: string) {
    await navigator.clipboard.writeText(code)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="space-y-8">
      {/* Create Class Card */}
      <section className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <span className="absolute inset-x-0 top-0 h-[2px] bg-blue-500/70" />

        <div className="flex items-start gap-3 mb-5 pb-4 border-b border-[var(--line)]">
          <div className="h-9 w-9 rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] flex items-center justify-center shrink-0">
            <PlusCircle className="h-4 w-4 text-[var(--muted)]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mb-0.5">
              01 · New class
            </p>
            <h2 className="text-base font-semibold tracking-[-0.02em]">
              Create a new class
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Generate an invite code, set the semester start, and optionally import the timetable.
            </p>
          </div>
        </div>

        <form
          ref={formRef}
          action={handleCreate}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <input
            name="collegeName"
            type="text"
            required
            placeholder="College (e.g. VESIT)"
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs outline-none focus:border-blue-500/60 transition-colors"
          />
          <input
            name="className"
            type="text"
            required
            placeholder="Class (e.g. D10A)"
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs outline-none focus:border-blue-500/60 transition-colors"
          />
          <input
            name="department"
            type="text"
            placeholder="Dept (e.g. Comps)"
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs outline-none focus:border-blue-500/60 transition-colors"
          />
          <input
            name="semester"
            type="number"
            min={1}
            max={8}
            defaultValue={4}
            placeholder="Sem"
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs font-mono tabular outline-none focus:border-blue-500/60 transition-colors"
          />
          <input
            name="academicYear"
            type="text"
            defaultValue="2026-27"
            placeholder="Year (e.g. 2026-27)"
            className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs font-mono tabular outline-none focus:border-blue-500/60 transition-colors"
          />
          <label className="w-full flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] px-0.5 sm:sr-only">
              Semester start date
            </span>
            <input
              name="semesterStartDate"
              type="date"
              aria-label="Semester start date"
              title="Semester start date (attendance locked before this date)"
              className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2.5 sm:py-2 text-xs font-mono tabular text-[var(--muted)] outline-none focus:border-blue-500/60 focus:text-[var(--ink)] transition-colors touch-manipulation"
            />
          </label>

          <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2.5 sm:py-2 rounded-xl hover:opacity-90 active:scale-[0.97] disabled:opacity-60 transition-all touch-manipulation cursor-pointer"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create class
            </button>

            {createError && (
              <p className="text-xs text-red-500 dark:text-red-400">
                {createError}
              </p>
            )}
            {createdCode && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex flex-wrap items-center gap-1.5">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>Created! Invite code:</span>
                <code className="font-mono font-semibold tracking-[0.2em] px-1.5 py-0.5 rounded bg-emerald-500/10">
                  {createdCode}
                </code>
              </p>
            )}
          </div>

          <div className="sm:col-span-2 lg:col-span-3 pt-2">
            <TimetableImporter
              classId={createdClassId ?? undefined}
              compact
              ensureClassId={ensureClassForImport}
            />
          </div>
        </form>
      </section>

      {/* All Classes & Members */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--muted)]">
              02
            </span>
            <h2 className="text-sm font-semibold tracking-[-0.01em]">
              All classes
            </h2>
            <span className="font-mono text-[11px] text-[var(--muted)] tabular">
              {classes.length}
            </span>
          </div>
          {roleError && (
            <p className="text-xs text-red-500 dark:text-red-400">{roleError}</p>
          )}
        </div>

        {classes.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center text-xs text-[var(--muted)]">
            No classes created yet. Use the form above to create your first class.
          </div>
        ) : (
          classes.map((cls) => {
            const isOpen = expandedId === cls.id
            return (
              <div
                key={cls.id}
                className="surface-card rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : cls.id)}
                  className="w-full px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors touch-manipulation cursor-pointer"
                >
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold tracking-[-0.02em] truncate">
                      {cls.name}
                    </h3>
                    <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5 truncate">
                      {cls.collegeName ? `${cls.collegeName} · ` : ''}
                      {cls.department ? `${cls.department} · ` : ''}Sem{' '}
                      {cls.semester} · {cls.academicYear}
                    </p>
                    {cls.semesterStartDate && (
                      <p className="font-mono text-[10px] text-[var(--muted)]/80 mt-0.5">
                        Starts {formatShortDate(cls.semesterStartDate)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 w-full sm:w-auto">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--muted)] tabular">
                      <Users className="h-3.5 w-3.5" />
                      {cls.members.length}
                    </span>

                    <div className="flex items-center gap-2">
                      <span
                        onClick={(e) => {
                          e.stopPropagation()
                          copyCode(cls.id, cls.inviteCode)
                        }}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-[0.18em] bg-black/5 dark:bg-white/5 border border-[var(--line)] px-2.5 py-1 rounded-lg hover:border-blue-500/40 active:scale-[0.95] transition-all touch-manipulation"
                        title="Copy invite code"
                      >
                        {cls.inviteCode}
                        {copiedId === cls.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3 text-[var(--muted)]" />
                        )}
                      </span>

                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[var(--muted)]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[var(--muted)]" />
                      )}
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--line)] px-4 sm:px-5 py-3">
                    {cls.members.length === 0 ? (
                      <p className="text-xs text-[var(--muted)] py-2">
                        No students have joined this class yet. Share code{' '}
                        <code className="font-mono font-semibold tracking-wider text-[var(--ink)]">
                          {cls.inviteCode}
                        </code>{' '}
                        so they can join.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--line)]">
                        {cls.members.map((m) => {
                          const isRep = m.role === 'rep'
                          const isBusy = busyKey === `${cls.id}:${m.userId}`
                          return (
                            <li
                              key={m.userId}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {m.fullName}
                                </p>
                                <p className="font-mono text-[11px] text-[var(--muted)]">
                                  {m.batch ? m.batch : 'No batch'}
                                </p>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider px-2 py-1 rounded-md border ${
                                    isRep
                                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                                      : 'border-[var(--line)] text-[var(--muted)]'
                                  }`}
                                >
                                  {isRep ? (
                                    <>
                                      <Shield className="h-3 w-3" /> CR
                                    </>
                                  ) : (
                                    <>
                                      <GraduationCap className="h-3 w-3" /> Student
                                    </>
                                  )}
                                </span>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleToggleRole(cls.id, m.userId, m.role)
                                  }
                                  className={`text-xs font-medium px-3 py-1.5 sm:py-1 rounded-xl border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1 ${
                                    isRep
                                      ? 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5'
                                      : 'border-transparent bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90'
                                  }`}
                                >
                                  {isBusy && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {isRep ? 'Remove CR' : 'Make CR'}
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </section>
    </div>
  )
}