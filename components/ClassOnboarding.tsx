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
    <div
      className={
        isAdmin ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'max-w-md'
      }
    >
      {/* Join Class Card */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
        <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
          <Users className="h-4.5 w-4.5 text-zinc-700 dark:text-zinc-300" />
        </div>
        <h2 className="text-base font-semibold">Join your class</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 mb-4">
          Have a 6-character invite code from your CR? Enter it below.
        </p>

        <form action={handleJoin} className="space-y-3">
          <div>
            <input
              name="inviteCode"
              type="text"
              required
              maxLength={6}
              placeholder="e.g. A1B2C3"
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm uppercase tracking-widest outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
            />
          </div>

          {joinError && (
            <p className="text-xs text-red-600 dark:text-red-400">{joinError}</p>
          )}

          <button
            type="submit"
            disabled={joinLoading}
            className="inline-flex items-center gap-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
          >
            {joinLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Join class
          </button>
        </form>
      </div>

      {/* Create Class Card (Admin only) */}
      {isAdmin && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
          <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
            <PlusCircle className="h-4.5 w-4.5 text-zinc-700 dark:text-zinc-300" />
          </div>
          <h2 className="text-base font-semibold">Create a class (Admin)</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 mb-4">
            Set up your class and get an invite code for classmates.
          </p>

          <form action={handleCreate} className="space-y-3">
            <input
              name="collegeName"
              type="text"
              required
              placeholder="College (e.g. VESIT, Mumbai)"
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
            />
            <input
              name="className"
              type="text"
              required
              placeholder="Class (e.g. D10A or SE Comps A)"
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                name="department"
                type="text"
                placeholder="Dept (e.g. Comps)"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
              />
              <input
                name="semester"
                type="number"
                min={1}
                max={8}
                defaultValue={4}
                placeholder="Sem"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
              />
            </div>

            {createError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {createError}
              </p>
            )}
            {createdCode && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" /> Created! Invite code:{' '}
                <strong>{createdCode}</strong>
              </p>
            )}

            <button
              type="submit"
              disabled={createLoading}
              className="inline-flex items-center gap-2 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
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