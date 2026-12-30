'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Inbox, X, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  approveChangeRequest,
  rejectChangeRequest,
} from '@/app/classes/[id]/attendance/actions'

export type PendingRequestItem = {
  id: string
  type: 'cancel' | 'extra'
  requesterName: string
  subjectName: string
  lectureDate: string
  startTime: string | null
  endTime: string | null
  room: string | null
  batch: string | null
  note: string | null
}

function formatTime(t: string | null) {
  if (!t) return ''
  const [hh, mm] = t.slice(0, 5).split(':').map(Number)
  const period = hh >= 12 ? 'PM' : 'AM'
  const hour12 = hh % 12 || 12
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`
}

export function PendingRequestsButton({
  classId,
  requests,
}: {
  classId: string
  requests: PendingRequestItem[]
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  async function handleApprove(requestId: string) {
    setBusyId(requestId)
    const res = await approveChangeRequest(classId, requestId)
    setBusyId(null)
    if (res?.error) {
      toast.error(res.error)
      return
    }
    toast.success('Request approved and applied')
    router.refresh()
  }

  async function handleReject(requestId: string) {
    setBusyId(requestId)
    const res = await rejectChangeRequest(classId, requestId)
    setBusyId(null)
    if (res?.error) {
      toast.error(res.error)
      return
    }
    toast.success('Request rejected')
    router.refresh()
  }

  const modal =
    open && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-end sm:items-start p-4 sm:p-6 bg-black/55 backdrop-blur-[2px] overscroll-none touch-none"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="touch-auto w-full sm:w-96 sm:mt-12 max-h-[85dvh] sm:max-h-[calc(100dvh-5rem)] flex flex-col overflow-hidden bg-[var(--canvas)] text-[var(--ink)] border border-[var(--line)] rounded-2xl shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between px-5 pt-5 pb-3.5 border-b border-[var(--line)]">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.02em]">
                    Pending requests
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    {requests.length === 0
                      ? 'You are all caught up.'
                      : `${requests.length} waiting for your review.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 touch-manipulation cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-3">
                {requests.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--line)] py-8 text-center text-xs text-[var(--muted)]">
                    No student change requests right now.
                  </div>
                ) : (
                  requests.map((r) => {
                    const isBusy = busyId === r.id
                    return (
                      <div
                        key={r.id}
                        className="surface-card rounded-xl p-3.5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider">
                              <span
                                className={
                                  r.type === 'cancel'
                                    ? 'text-red-500 dark:text-red-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }
                              >
                                {r.type === 'cancel' ? 'Cancel' : 'Extra'}
                              </span>
                              <span className="text-[var(--muted)]">·</span>
                              <span className="text-[var(--muted)] truncate">
                                by {r.requesterName}
                              </span>
                            </div>
                            <p className="text-sm font-semibold tracking-[-0.01em] mt-0.5">
                              {r.subjectName}
                            </p>
                            <p className="text-[11px] font-mono text-[var(--muted)] mt-0.5">
                              {r.lectureDate}
                              {r.startTime
                                ? ` · ${formatTime(r.startTime)}${r.endTime ? `–${formatTime(r.endTime)}` : ''}`
                                : ''}
                              {r.batch ? ` · ${r.batch}` : ''}
                              {r.room ? ` · ${r.room}` : ''}
                            </p>
                          </div>
                        </div>

                        {r.note && (
                          <p className="text-xs text-[var(--muted)] bg-black/[0.03] dark:bg-white/[0.04] rounded-lg px-2.5 py-1.5">
                            &ldquo;{r.note}&rdquo;
                          </p>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReject(r.id)}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border border-[var(--line)] text-[var(--muted)] hover:border-red-500/50 hover:text-red-500 hover:bg-red-500/10 active:scale-[0.97] transition-all touch-manipulation cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                            Reject
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprove(r.id)}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 active:scale-[0.97] transition-all touch-manipulation cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Pending change requests"
        title="Pending change requests"
        className="relative h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
      >
        <Inbox className="h-3.5 w-3.5" />
        {requests.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 inline-flex items-center justify-center rounded-full bg-amber-500 text-zinc-950 text-[10px] font-mono font-bold tabular">
            {requests.length}
          </span>
        )}
      </button>

      {modal}
    </>
  )
}