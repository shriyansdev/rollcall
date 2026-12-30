'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Loader2, ArrowRight } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [isSignUp, setIsSignUp] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{
    type: 'error' | 'success'
    text: string
  } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      })

      if (error) {
        setMessage({ type: 'error', text: error.message })
      } else {
        setMessage({
          type: 'success',
          text: 'Account created! If email confirmation is enabled in Supabase, check your inbox. Otherwise, you can log in now.',
        })
        setIsSignUp(false)
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        setMessage({ type: 'error', text: error.message })
      } else {
        router.push('/dashboard')
        router.refresh()
      }
    }

    setLoading(false)
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-5">
      <div className="absolute top-4 right-5">
        <ThemeToggle />
      </div>

      <div className="surface-card relative overflow-hidden w-full max-w-sm rounded-2xl p-7">
        <span className="absolute inset-x-0 top-0 h-[2px] bg-blue-500/70" />

        <div className="mb-7">
          <div className="flex items-center gap-2.5 mb-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 32 32"
              fill="none"
              className="h-6 w-6 shrink-0"
            >
              <rect
                width="32"
                height="32"
                rx="8"
                className="fill-zinc-950 dark:fill-white"
              />
              <path
                d="M9.5 16.5L13.8 20.8L22.5 11.2"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-white dark:stroke-zinc-950"
              />
            </svg>
            <span className="font-semibold tracking-[-0.02em] text-sm">
              RollCall
            </span>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)] mb-1">
            {isSignUp ? 'New enrollment' : 'Member access'}
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.03em]">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-xs text-[var(--muted)] mt-1.5 leading-relaxed">
            {isSignUp
              ? 'Track your attendance independently across semesters.'
              : 'Sign in to check your timetable, 75% standing, and daily ledger.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <label className="block space-y-1.5">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                Full name
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/60 transition-colors"
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
              Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/60 transition-colors"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
              Password
            </span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3.5 py-2.5 text-sm placeholder:text-[var(--muted)]/60 outline-none focus:border-blue-500/60 transition-colors"
            />
          </label>

          {message && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                message.type === 'error'
                  ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
              }`}
            >
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-medium py-2.5 hover:opacity-90 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                {isSignUp ? 'Create account' : 'Sign in'}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[var(--line)] text-center">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setMessage(null)
            }}
            className="text-xs text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            {isSignUp
              ? 'Already have an account? Sign in'
              : "Don't have an account? Sign up"}
          </button>
        </div>
      </div>
    </main>
  )
}