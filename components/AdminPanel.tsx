'use client'

import { useState } from 'react'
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
  inviteCode: string
  members: AdminMember[]
}

export function AdminPanel({ classes }: { classes: AdminClass[] }) {
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createdCode, setCreatedCode] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(
    classes[0]?.id ?? null
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [roleError, setRoleError] = useState<string | null>(null)

  async function handleCreate(formData: FormData) {
    setCreating(true)
    setCreateError(null)
    setCreatedCode(null)
    const res = await adminCreateClass(formData)
    if (res?.error) {
      setCreateError(res.error)
    } else if (res?.inviteCode) {
      setCreatedCode(res.inviteCode)
    }
    setCreating(false)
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
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
            <PlusCircle className="h-4.5 w-4.5 text-zinc-700 dark:text-zinc-300" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Create a new class</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Generate an invite code to share with the class group.
            </p>
          </div>
        </div>

        <form
          action={handleCreate}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input
            name="collegeName"
            type="text"
            required
            placeholder="College (e.g. VESIT)"
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />
          <input
            name="className"
            type="text"
            required
            placeholder="Class (e.g. D10A)"
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />
          <input
            name="department"
            type="text"
            placeholder="Dept (e.g. Comps)"
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />
          <input
            name="semester"
            type="number"
            min={1}
            max={8}
            defaultValue={4}
            placeholder="Sem"
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />
          <input
            name="academicYear"
            type="text"
            defaultValue="2026-27"
            placeholder="Year (e.g. 2026-27)"
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />

          <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.97] active:opacity-90 disabled:opacity-60 transition-all touch-manipulation cursor-pointer"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create class
            </button>

            {createError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {createError}
              </p>
            )}
            {createdCode && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" />
                Created! Invite code:{' '}
                <strong className="tracking-widest">{createdCode}</strong>
              </p>
            )}
          </div>
        </form>
      </section>

      {/* All Classes & Members */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            All classes ({classes.length})
          </h2>
          {roleError && (
            <p className="text-xs text-red-600 dark:text-red-400">{roleError}</p>
          )}
        </div>

        {classes.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 text-sm text-zinc-500 dark:text-zinc-400">
            No classes created yet. Use the form above to create your first class.
          </div>
        ) : (
          classes.map((cls) => {
            const isOpen = expandedId === cls.id
            return (
              <div
                key={cls.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : cls.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors touch-manipulation cursor-pointer"
                >
                  <div>
                    <h3 className="text-base font-semibold tracking-tight">
                      {cls.name}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {cls.collegeName ? `${cls.collegeName} · ` : ''}
                      {cls.department ? `${cls.department} · ` : ''}Semester{' '}
                      {cls.semester} · {cls.academicYear}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <Users className="h-3.5 w-3.5" />
                      {cls.members.length}
                    </span>

                    <span
                      onClick={(e) => {
                        e.stopPropagation()
                        copyCode(cls.id, cls.inviteCode)
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-[0.95] active:bg-zinc-300 dark:active:bg-zinc-600 transition-all touch-manipulation"
                      title="Copy invite code"
                    >
                      {cls.inviteCode}
                      {copiedId === cls.id ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3 text-zinc-400" />
                      )}
                    </span>

                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-zinc-100 dark:border-zinc-800 px-5 py-3">
                    {cls.members.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
                        No students have joined this class yet. Share code{' '}
                        <strong>{cls.inviteCode}</strong> so they can join.
                      </p>
                    ) : (
                      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {cls.members.map((m) => {
                          const isRep = m.role === 'rep'
                          const isBusy = busyKey === `${cls.id}:${m.userId}`
                          return (
                            <li
                              key={m.userId}
                              className="py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {m.fullName}
                                </p>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {m.batch ? m.batch : 'No batch'}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md ${
                                    isRep
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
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
                                  className={`text-xs font-medium px-3 py-1 rounded-lg border transition-all touch-manipulation active:scale-[0.95] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1 ${
                                    isRep
                                      ? 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:bg-zinc-200 dark:active:bg-zinc-700'
                                      : 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 active:opacity-90'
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