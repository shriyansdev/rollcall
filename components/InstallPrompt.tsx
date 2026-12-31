'use client'

import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'rollcall_install_dismissed'

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSHint, setShowIOSHint] = useState(false)
  const [hidden, setHidden] = useState(true)

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true

    if (isStandalone) return
    if (localStorage.getItem(DISMISS_KEY) === '1') return

    const ua = window.navigator.userAgent.toLowerCase()
    const ios = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window)
    setIsIOS(ios)

    if (ios) {
      setHidden(false)
      return
    }

    function handleBeforeInstall(e: Event) {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setHidden(false)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    return () =>
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
  }, [])

  function handleDismiss() {
    localStorage.setItem(DISMISS_KEY, '1')
    setHidden(true)
    setShowIOSHint(false)
  }

  async function handleInstall() {
    if (isIOS) {
      setShowIOSHint((v) => !v)
      return
    }
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setHidden(true)
    }
    setDeferredPrompt(null)
  }

  if (hidden) return null

  return (
    <div className="relative">
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex items-center gap-1.5 text-xs font-medium border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.04] rounded-xl px-2.5 py-1.5 hover:border-blue-500/40 active:scale-[0.96] transition-all touch-manipulation cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          Install app
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="p-1 text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {isIOS && showIOSHint && (
        <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--line)] bg-[var(--canvas)] shadow-lg p-3 text-xs text-[var(--muted)] z-50">
          Tap <Share className="inline h-3.5 w-3.5 mx-0.5 text-[var(--ink)]" />{' '}
          <span className="text-[var(--ink)] font-medium">Share</span>, then{' '}
          <span className="text-[var(--ink)] font-medium">
            Add to Home Screen
          </span>{' '}
          to install RollCall.
        </div>
      )}
    </div>
  )
}