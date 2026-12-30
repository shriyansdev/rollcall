'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'

export function CopyInviteCode({
  code,
  className = '',
}: {
  code: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    e.stopPropagation()

    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success('Invite code copied')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Could not copy invite code')
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy invite code ${code}`}
      title="Copy invite code"
      className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold tracking-[0.2em] px-2.5 py-1 rounded-md bg-black/5 dark:bg-white/5 border border-[var(--line)] hover:border-blue-500/40 hover:bg-black/10 dark:hover:bg-white/10 active:scale-[0.97] transition-all touch-manipulation cursor-pointer ${className}`}
    >
      <span>{code}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" strokeWidth={2.5} />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
      )}
    </button>
  )
}