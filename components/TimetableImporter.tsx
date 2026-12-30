'use client'

import { useState } from 'react'
import {
  Copy,
  Check,
  Sparkles,
  Trash2,
  Loader2,
  Upload,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { importTimetableBulk, type ImportedSlot } from '@/app/classes/[id]/actions'

const EXTRACTION_PROMPT = `Extract the weekly timetable from this image into a JSON array ONLY (no markdown, no explanation).

Rules for reading this college timetable:
- Each cell follows patterns like: "SUBJECT (TEACHER) ROOM" (e.g., "BEE (AZ) 522" or "M1 (AD) 517").
- Ignore the teacher initials in parentheses like (SHK), (SRM), (AD), (SS).
- Put numbers/codes like 522, 523, 517, 10A into "room".
- Skip "BREAK" rows and "Extra lecture" notes.
- If a cell says "TUT", set "type": "tutorial". If it says "BATCH I" / "BATCH 1" / "BATCH II" / "BATCH 2", set "type": "lab" and put "Batch 1" or "Batch 2" in "batch". Otherwise set "type": "lecture" and "batch": null.
- Use 24-hour "HH:MM" format for times (e.g., "08:30", "13:30").
- Use "day_of_week" as a number: 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday.

Return strictly a JSON array in this format:
[
  {
    "subject": "BEE",
    "type": "lecture",
    "day_of_week": 1,
    "start_time": "08:30",
    "end_time": "09:30",
    "room": "522",
    "batch": null
  }
]`

const DAY_NAMES: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

export function TimetableImporter({
  classId,
  ensureClassId,
  defaultOpen = false,
  compact = false,
}: {
  classId?: string
  ensureClassId?: () => Promise<string | null>
  defaultOpen?: boolean
  compact?: boolean
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [copied, setCopied] = useState(false)
  const [rawJson, setRawJson] = useState('')
  const [preview, setPreview] = useState<ImportedSlot[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  async function copyPrompt() {
    await navigator.clipboard.writeText(EXTRACTION_PROMPT)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handlePreview() {
    setError(null)
    setSavedMsg(null)
    try {
      const cleaned = rawJson
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/, '')
        .replace(/\s*```$/, '')
      const parsed = JSON.parse(cleaned)
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setError('Please paste a non-empty JSON array.')
        return
      }
      setPreview(parsed)
    } catch {
      setError('Invalid JSON. Make sure you copied the full [ ... ] array.')
    }
  }

  function removeRow(index: number) {
    setPreview((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSave() {
    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      const targetClassId =
        classId ?? (ensureClassId ? await ensureClassId() : null)
      if (!targetClassId) {
        setError('Fill in the class details above first to create the class.')
        return
      }

      const res = await importTimetableBulk(targetClassId, preview)
      if (res?.error) {
        setError(res.error)
      } else {
        setSavedMsg(`Imported ${res.count} timetable slots successfully!`)
        setPreview([])
        setRawJson('')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      className={`surface-card rounded-2xl overflow-hidden ${compact ? '' : 'mb-6'}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors touch-manipulation cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0"/>
          <h2 className="text-sm font-semibold tracking-[-0.01em] truncate">
            Quick import from screenshot
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] shrink-0">
            AI JSON
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 text-[var(--muted)] shrink-0"/>
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--muted)] shrink-0"/>
        )}
      </button>

      {isOpen && (
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-4 border-t border-[var(--line)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[var(--muted)] leading-relaxed">
              <span className="font-mono text-[11px] text-[var(--ink)]">01</span>{' '}
              Copy the prompt and attach a screenshot of your timetable in Gemini.{' '}
              <span className="font-mono text-[11px] text-[var(--ink)]">02</span>{' '}
              Paste the JSON below to preview before saving.
            </p>
            <button
              type="button"
              onClick={copyPrompt}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] rounded-xl px-3 py-2 sm:py-1.5 hover:border-blue-500/40 active:scale-[0.96] transition-all touch-manipulation cursor-pointer shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500"/>
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--muted)]"/>
              )}
              {copied ? 'Prompt copied' : 'Copy AI prompt'}
            </button>
          </div>

          <textarea
            rows={4}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder='Paste JSON array here, e.g. [{"subject":"BEE","type":"lecture","day_of_week":1,"start_time":"08:30","end_time":"09:30","room":"522","batch":null}]'
            className="w-full rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.02] p-3 text-xs font-mono outline-none focus:border-blue-500/60 transition-colors"
          />

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            <button
              type="button"
              onClick={handlePreview}
              disabled={!rawJson.trim()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3.5 py-2.5 sm:py-2 rounded-xl hover:opacity-90 active:scale-[0.97] transition-all touch-manipulation disabled:opacity-45 cursor-pointer"
            >
              Preview slots
            </button>
            {error && (
              <span className="text-xs text-red-500 dark:text-red-400">
                {error}
              </span>
            )}
            {savedMsg && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                {savedMsg}
              </span>
            )}
          </div>

          {preview.length > 0 && (
            <div className="pt-4 border-t border-[var(--line)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--muted)] tabular">
                  Review {preview.length} extracted slots
                </span>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-emerald-600 text-white px-3.5 py-2 sm:py-1.5 rounded-xl hover:bg-emerald-500 active:scale-[0.97] transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin"/>
                  ) : (
                    <Upload className="h-3.5 w-3.5"/>
                  )}
                  {classId ? 'Save to timetable' : 'Create class & save timetable'}
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                <table className="w-full min-w-[540px] text-xs text-left">
                  <thead className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] bg-black/[0.02] dark:bg-white/[0.025] border-b border-[var(--line)]">
                    <tr>
                      <th className="py-2.5 px-3">Day</th>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Room</th>
                      <th className="py-2.5 px-3">Batch</th>
                      <th className="py-2.5 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {preview.map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2 px-3 font-mono">
                          {DAY_NAMES[row.day_of_week] || row.day_of_week}
                        </td>
                        <td className="py-2 px-3 font-mono tabular text-[var(--muted)]">
                          {row.start_time} – {row.end_time}
                        </td>
                        <td className="py-2 px-3 font-semibold">
                          {row.subject}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] uppercase text-[var(--muted)]">
                          {row.type}
                        </td>
                        <td className="py-2 px-3 font-mono tabular">
                          {row.room || '—'}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-blue-600 dark:text-blue-400">
                          {row.batch || 'All'}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="p-1.5 rounded-lg text-[var(--muted)] hover:text-red-500 hover:bg-red-500/10 active:scale-[0.9] transition-all touch-manipulation cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5"/>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}