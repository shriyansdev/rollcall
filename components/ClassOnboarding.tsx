'use client'

import { useState } from 'react'
import { Users, PlusCircle, Loader2, Check } from 'lucide-react'
import { createClass, joinClass } from '@/app/dashboard/actions'

export function ClassOnboarding({ isAdmin = false }: { isAdmin?: boolean }) {
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createdCode, setCreatedCode] = useState<string | null>(null)

  async function handleJoin(formData: FormData) {
    setJoinLoading(true)
    setJoinError(null)
    const res = await joinClass(formData)
    if (res?.error) setJoinError(res.error)
    setJoinLoading(false)
  }

  async function handleCreate(formData: FormData) {
    setCreateLoading(true)
    setCreateError(null)
    setCreatedCode(null)
    const res = await createClass(formData)
    if (res?.error) {
      setCreateError(res.error)
    } else if (res?.inviteCode) {
      setCreatedCode(res.inviteCode)
    }
    setCreateLoading(false)
  }

  return (
    <div className={isAdmin ? 'grid grid-cols-1 md:grid-cols-2 gap-5' : 'w-full'}>
      {/* Join Class Card */}
      <div className="surface-card rounded-2xl p-6 sm:p-7">
        <div className="h-10 w-10 rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--line)] flex items-center justify-center mb-4">
          <Users className="h-4.5 w-4.5 text-[var(--ink)]" />
        </div>
        <h2 className="text-lg font-semibold tracking-[-0.02em]">
          Join your class
        </h2>
        <p className="text-sm text-[var(--muted)] mt-1 mb-5">
          Enter the 6-character invite code shared by your CR.
        </p>

        <form action={handleJoin} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              name="inviteCode"
              type="text"
              required
              maxLength={6}
              placeholder="A1B2C3"
              className="flex-1 rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3.5 py-2.5 text-sm font-mono uppercase tracking-[0.2em] placeholder:tracking-[0.2em] placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/50 transition-colors"
            />
            <button
              type="submit"
              disabled={joinLoading}
              className="inline-flex items-center justify-center gap-2 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-5 py-2.5 rounded-xl hover:opacity-90 active:scale-[0.98] disabled:opacity-60 transition-all touch-manipulation cursor-pointer whitespace-nowrap shrink-0"
            >
              {joinLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Join class
            </button>
          </div>

          {joinError && (
            <p className="text-xs text-red-600 dark:text-red-400">{joinError}</p>
          )}
        </form>
      </div>

      {/* Create Class Card (Admin only) */}
      {isAdmin && (
        <div className="surface-card rounded-2xl p-6 sm:p-7">
          <div className="h-10 w-10 rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--line)] flex items-center justify-center mb-4">
            <PlusCircle className="h-4.5 w-4.5 text-[var(--ink)]" />
          </div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            Create a class
          </h2>
          <p className="text-sm text-[var(--muted)] mt-1 mb-5">
            Set up a division and generate an invite code for classmates.
          </p>

          <form action={handleCreate} className="space-y-3">
            <input
              name="collegeName"
              type="text"
              required
              placeholder="College (e.g. VESIT, Mumbai)"
              className="w-full rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/50 transition-colors"
            />
            <input
              name="className"
              type="text"
              required
              placeholder="Class (e.g. D10A or SE Comps A)"
              className="w-full rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/50 transition-colors"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                name="department"
                type="text"
                placeholder="Dept (e.g. Comps)"
                className="w-full rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/50 transition-colors"
              />
              <input
                name="semester"
                type="number"
                min={1}
                max={8}
                defaultValue={4}
                placeholder="Sem"
                className="w-full rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/50 transition-colors"
              />
            </div>

            {createError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {createError}
              </p>
            )}
            {createdCode && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" /> Created! Invite code:{' '}
                <code className="font-mono font-semibold tracking-[0.18em]">
                  {createdCode}
                </code>
              </p>
            )}

            <button
              type="submit"
              disabled={createLoading}
              className="inline-flex items-center justify-center gap-2 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-5 py-2.5 rounded-xl hover:opacity-90 active:scale-[0.98] disabled:opacity-60 transition-all touch-manipulation cursor-pointer"
            >
              {createLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create class
            </button>
          </form>
        </div>
      )}
    </div>
  )
}