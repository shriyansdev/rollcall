'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import {
  Bell,
  X,
  CheckCheck,
  Ban,
  PlusCircle,
  CalendarOff,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '@/app/actions/notifications'

export type NotificationItem = {
  id: string
  type: 'cancelled' | 'extra' | 'holiday' | 'request_approved' | 'request_rejected'
  title: string
  body: string | null
  href: string | null
  is_read: boolean
  created_at: string
}

function formatTimeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days === 1) return 'Yesterday'
  return `${days}d ago`
}

function NotificationIcon({ type }: { type: NotificationItem['type'] }) {
  switch (type) {
    case 'cancelled':
      return <Ban className="h-4 w-4 text-red-500 dark:text-red-400 shrink-0" />
    case 'extra':
      return (
        <PlusCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      )
    case 'holiday':
      return (
        <CalendarOff className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />
      )
    case 'request_approved':
      return (
        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      )
    case 'request_rejected':
      return (
        <XCircle className="h-4 w-4 text-red-500 dark:text-red-400 shrink-0" />
      )
  }
}

export function NotificationBell({
  initialNotifications,
}: {
  initialNotifications: NotificationItem[]
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    setItems(initialNotifications)
  }, [initialNotifications])

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  const unreadCount = items.filter((n) => !n.is_read).length

  async function handleItemClick(item: NotificationItem) {
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      )
      await markNotificationRead(item.id)
    }
    setOpen(false)
    if (item.href) {
      router.push(item.href)
    } else {
      router.refresh()
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    await markAllNotificationsRead()
    router.refresh()
  }

  const modal =
    open && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-[2px] overscroll-none touch-none"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="touch-auto w-full max-w-md max-h-[85dvh] flex flex-col overflow-hidden bg-[var(--canvas)] text-[var(--ink)] border border-[var(--line)] rounded-2xl shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between gap-2 px-5 pt-5 pb-3.5 border-b border-[var(--line)]">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.02em]">
                    Notifications
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    {unreadCount === 0
                      ? 'You are all caught up.'
                      : `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Mark all read</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--line)] px-4 py-9 text-center space-y-1">
                    <p className="text-xs font-medium text-[var(--ink)]/80">
                      Nothing here yet
                    </p>
                    <p className="text-[11px] text-[var(--muted)]">
                      Cancelled lectures, extra lectures, and holidays show up
                      here.
                    </p>
                  </div>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 active:scale-[0.98] transition-all touch-manipulation cursor-pointer ${
                        item.is_read
                          ? 'border-[var(--line)]/60 bg-transparent hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                          : 'border-blue-500/30 bg-blue-500/[0.04] hover:bg-blue-500/[0.08]'
                      }`}
                    >
                      <div className="mt-0.5">
                        <NotificationIcon type={item.type} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-sm leading-snug tracking-[-0.01em] ${
                              item.is_read ? 'font-medium' : 'font-semibold'
                            }`}
                          >
                            {item.title}
                          </p>
                          {!item.is_read && (
                            <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                          )}
                        </div>
                        {item.body && (
                          <p className="text-xs text-[var(--muted)] mt-0.5 leading-relaxed">
                            {item.body}
                          </p>
                        )}
                        <p className="text-[10px] font-mono text-[var(--muted)] mt-1.5">
                          {formatTimeAgo(item.created_at)}
                        </p>
                      </div>
                    </button>
                  ))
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
        aria-label="Notifications"
        title="Notifications"
        className="relative h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.97] transition-all touch-manipulation cursor-pointer"
      >
        <Bell className="h-3.5 w-3.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 inline-flex items-center justify-center rounded-full bg-blue-500 text-white text-[10px] font-mono font-bold tabular">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {modal}
    </>
  )
}