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

export function TimetableImporter({ classId }: { classId: string }) {
  const [isOpen, setIsOpen] = useState(false)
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
    const res = await importTimetableBulk(classId, preview)
    if (res?.error) {
      setError(res.error)
    } else {
      setSavedMsg(`Imported ${res.count} timetable slots successfully!`)
      setPreview([])
      setRawJson('')
    }
    setSaving(false)
  }

  return (
    <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden mb-6">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors touch-manipulation cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4.5 w-4.5 text-zinc-500"/>
          <h2 className="text-base font-semibold">
            Quick import from screenshot
          </h2>
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0"/>
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0"/>
        )}
      </button>

      {isOpen && (
        <div className="px-6 pb-6 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              1. Copy the prompt and paste it with a screenshot of your class
              timetable into Gemini. 2. Paste the returned JSON below to preview
              &amp; verify before saving.
            </p>
            <button
              type="button"
              onClick={copyPrompt}
              className="inline-flex items-center gap-1.5 text-xs font-medium border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:scale-[0.96] active:bg-zinc-100 dark:active:bg-zinc-800 transition-all touch-manipulation cursor-pointer shrink-0"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500"/>
              ) : (
                <Copy className="h-3.5 w-3.5"/>
              )}
              {copied ? 'Prompt copied!' : 'Copy AI prompt'}
            </button>
          </div>

          <textarea
            rows={4}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder='Paste JSON array here, e.g. [{"subject":"BEE","type":"lecture","day_of_week":1,"start_time":"08:30","end_time":"09:30","room":"522","batch":null}]'
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent p-3 text-xs font-mono outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
          />

          <div className="flex items-center gap-3 mt-3">
            <button
              type="button"
              onClick={handlePreview}
              disabled={!rawJson.trim()}
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3.5 py-2 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.97] active:opacity-90 transition-all touch-manipulation disabled:opacity-50 cursor-pointer"
            >
              Preview slots
            </button>
            {error && <span className="text-xs text-red-500">{error}</span>}
            {savedMsg && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                {savedMsg}
              </span>
            )}
          </div>

          {preview.length > 0 && (
            <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold">
                  Review {preview.length} extracted slots before saving
                </span>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-600 text-white px-3.5 py-1.5 rounded-lg hover:bg-emerald-500 active:scale-[0.97] active:bg-emerald-700 transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin"/>
                  ) : (
                    <Upload className="h-3.5 w-3.5"/>
                  )}
                  Save to timetable
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-zinc-500 border-b border-zinc-100 dark:border-zinc-800">
                    <tr>
                      <th className="py-2 pr-3">Day</th>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Room</th>
                      <th className="py-2 pr-3">Batch</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {preview.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3">
                          {DAY_NAMES[row.day_of_week] || row.day_of_week}
                        </td>
                        <td className="py-2 pr-3">
                          {row.start_time} – {row.end_time}
                        </td>
                        <td className="py-2 pr-3 font-medium">{row.subject}</td>
                        <td className="py-2 pr-3 capitalize">{row.type}</td>
                        <td className="py-2 pr-3">{row.room || '—'}</td>
                        <td className="py-2 pr-3">{row.batch || 'All'}</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 active:scale-[0.9] active:bg-red-50 dark:active:bg-red-950/40 transition-all touch-manipulation cursor-pointer"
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