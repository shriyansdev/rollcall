'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Clock,
  MapPin,
  Loader2,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  addSubject,
  deleteSubject,
  addTimetableSlot,
  updateTimetableSlot,
  deleteTimetableSlot,
} from '@/app/classes/[id]/actions'

type Subject = {
  id: string
  name: string
  short_name: string | null
  type: 'lecture' | 'lab' | 'tutorial'
}

type Slot = {
  id: string
  subject_id: string
  day_of_week: number
  start_time: string
  end_time: string
  room: string | null
  batch: string | null
  subjects: { name: string; short_name: string | null; type: string } | null
}

const DAYS = [
  { id: 1, label: 'Monday' },
  { id: 2, label: 'Tuesday' },
  { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' },
  { id: 5, label: 'Friday' },
  { id: 6, label: 'Saturday' },
]

function formatTime(t: string) {
  const [hh, mm] = t.slice(0, 5).split(':').map(Number)
  const period = hh >= 12 ? 'PM' : 'AM'
  const hour12 = hh % 12 || 12
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`
}

export function TimetableManager({
  classId,
  isRep,
  subjects,
  slots,
}: {
  classId: string
  isRep: boolean
  subjects: Subject[]
  slots: Slot[]
}) {
  const router = useRouter()

  const [subjectsOpen, setSubjectsOpen] = useState(false)

  const [subLoading, setSubLoading] = useState(false)
  const [subError, setSubError] = useState<string | null>(null)

  const [slotLoading, setSlotLoading] = useState(false)
  const [slotError, setSlotError] = useState<string | null>(null)

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    subjectId: '',
    room: '',
    batch: '',
    startTime: '',
    endTime: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  async function handleAddSubject(formData: FormData) {
    setSubLoading(true)
    setSubError(null)
    const res = await addSubject(classId, formData)
    if (res?.error) setSubError(res.error)
    setSubLoading(false)
    router.refresh()
  }

  async function handleAddSlot(formData: FormData) {
    setSlotLoading(true)
    setSlotError(null)
    const res = await addTimetableSlot(classId, formData)
    if (res?.error) setSlotError(res.error)
    setSlotLoading(false)
    router.refresh()
  }

  function startEdit(slot: Slot) {
    setEditingId(slot.id)
    setEditError(null)
    setEditForm({
      subjectId: slot.subject_id,
      room: slot.room || '',
      batch: slot.batch || '',
      startTime: slot.start_time.slice(0, 5),
      endTime: slot.end_time.slice(0, 5),
    })
  }

  async function saveEdit(slotId: string) {
    setSavingEdit(true)
    setEditError(null)
    const res = await updateTimetableSlot(classId, slotId, {
      subjectId: editForm.subjectId,
      room: editForm.room || null,
      batch: editForm.batch || null,
      startTime: editForm.startTime,
      endTime: editForm.endTime,
    })
    setSavingEdit(false)
    if (res?.error) {
      setEditError(res.error)
      return
    }
    setEditingId(null)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {/* Subjects Section (Collapsible) */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setSubjectsOpen((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors touch-manipulation cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-[var(--muted)]" />
            <h2 className="text-sm font-semibold tracking-[-0.01em]">
              Subjects
            </h2>
            <span className="font-mono text-[11px] text-[var(--muted)] tabular">
              {subjects.length}
            </span>
          </div>
          {subjectsOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--muted)] shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--muted)] shrink-0" />
          )}
        </button>

        {subjectsOpen && (
          <div className="px-5 pb-5 pt-4 border-t border-[var(--line)] space-y-4">
            {subjects.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No subjects added yet.
                {isRep ? ' Add your first subject below.' : ''}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.03] px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium">{sub.name}</span>
                    {sub.short_name && sub.short_name !== sub.name && (
                      <span className="font-mono text-[11px] text-[var(--muted)]">
                        {sub.short_name}
                      </span>
                    )}
                    <span className="font-mono text-[10px] uppercase text-[var(--muted)]">
                      · {sub.type}
                    </span>
                    {isRep && (
                      <button
                        type="button"
                        onClick={() => deleteSubject(classId, sub.id)}
                        title="Delete subject"
                        className="p-0.5 rounded text-[var(--muted)] hover:text-red-500 active:scale-[0.9] transition-all touch-manipulation cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isRep && (
              <form
                action={handleAddSubject}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-4 border-t border-[var(--line)]"
              >
                <input
                  name="name"
                  required
                  placeholder="Subject name (e.g. Engg Maths II)"
                  className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs outline-none focus:border-blue-500/60 transition-colors"
                />
                <input
                  name="shortName"
                  placeholder="Short (e.g. EM-II)"
                  className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs outline-none focus:border-blue-500/60 transition-colors"
                />
                <div className="flex gap-2">
                  <select
                    name="type"
                    defaultValue="lecture"
                    className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-xs outline-none focus:border-blue-500/60"
                  >
                    <option value="lecture">Lecture</option>
                    <option value="lab">Lab</option>
                    <option value="tutorial">Tutorial</option>
                  </select>
                  <button
                    type="submit"
                    disabled={subLoading}
                    className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-2 text-xs font-medium hover:opacity-90 active:scale-[0.96] transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
                  >
                    {subLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add
                  </button>
                </div>
                {subError && (
                  <p className="sm:col-span-4 text-xs text-red-500">{subError}</p>
                )}
              </form>
            )}
          </div>
        )}
      </section>

      {/* Add Timetable Slot Form (CR only) */}
      {isRep && subjects.length > 0 && (
        <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">
              Add weekly lecture slot
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
              Recurring
            </span>
          </div>

          <form
            action={handleAddSlot}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <select
              name="subjectId"
              required
              className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-blue-500/60"
            >
              <option value="">Select subject...</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.type})
                </option>
              ))}
            </select>

            <select
              name="dayOfWeek"
              defaultValue="1"
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-blue-500/60"
            >
              {DAYS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>

            <input
              name="startTime"
              type="time"
              required
              className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs font-mono tabular outline-none focus:border-blue-500/60"
            />
            <input
              name="endTime"
              type="time"
              required
              className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs font-mono tabular outline-none focus:border-blue-500/60"
            />

            <button
              type="submit"
              disabled={slotLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-2 text-xs font-medium hover:opacity-90 active:scale-[0.96] transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
            >
              {slotLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add slot
            </button>

            <input
              name="room"
              placeholder="Room (optional, e.g. 302)"
              className="sm:col-span-3 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs outline-none focus:border-blue-500/60"
            />
            <input
              name="batch"
              placeholder="Lab batch (optional, blank for whole class)"
              className="sm:col-span-3 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-xs outline-none focus:border-blue-500/60"
            />

            {slotError && (
              <p className="sm:col-span-6 text-xs text-red-500">{slotError}</p>
            )}
          </form>
        </section>
      )}

      {/* Weekly Timetable Display */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-[-0.01em]">
            Weekly timetable
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] tabular">
            {slots.length} slots
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAYS.map((day) => {
            const daySlots = slots
              .filter((s) => s.day_of_week === day.id)
              .sort((a, b) => a.start_time.localeCompare(b.start_time))

            return (
              <div
                key={day.id}
                className="surface-card rounded-2xl p-4 flex flex-col"
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--line)]">
                  <h3 className="text-xs font-mono uppercase tracking-[0.1em] text-[var(--muted)]">
                    {day.label}
                  </h3>
                  {daySlots.length > 0 && (
                    <span className="font-mono text-[10px] text-[var(--muted)] tabular">
                      {daySlots.length}
                    </span>
                  )}
                </div>

                {daySlots.length === 0 ? (
                  <p className="text-xs text-[var(--muted)] py-2">
                    No lectures scheduled
                  </p>
                ) : (
                  <div className="space-y-2">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-[var(--line)] bg-black/[0.02] dark:bg-white/[0.025] p-3 flex items-start justify-between gap-2"
                      >
                        {editingId === slot.id ? (
                          <div className="space-y-2 w-full">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={editForm.subjectId}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    subjectId: e.target.value,
                                  })
                                }
                                className="text-xs rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 outline-none"
                              >
                                {subjects.map((sub) => (
                                  <option key={sub.id} value={sub.id}>
                                    {sub.short_name || sub.name} ({sub.type})
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                placeholder="Room (e.g. B32)"
                                value={editForm.room}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    room: e.target.value,
                                  })
                                }
                                className="text-xs rounded-lg border border-[var(--line)] bg-transparent px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="time"
                                value={editForm.startTime}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    startTime: e.target.value,
                                  })
                                }
                                className="text-xs font-mono rounded-lg border border-[var(--line)] bg-transparent px-2 py-1.5 outline-none tabular"
                              />
                              <input
                                type="time"
                                value={editForm.endTime}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    endTime: e.target.value,
                                  })
                                }
                                className="text-xs font-mono rounded-lg border border-[var(--line)] bg-transparent px-2 py-1.5 outline-none tabular"
                              />
                              <input
                                type="text"
                                placeholder="Batch (1, 2...)"
                                value={editForm.batch}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    batch: e.target.value,
                                  })
                                }
                                className="text-xs rounded-lg border border-[var(--line)] bg-transparent px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            {editError && (
                              <p className="text-[11px] text-red-500">
                                {editError}
                              </p>
                            )}
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] active:scale-[0.95] transition-all touch-manipulation cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" /> Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => saveEdit(slot.id)}
                                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 active:scale-[0.95] transition-all touch-manipulation disabled:opacity-50 cursor-pointer"
                              >
                                {savingEdit ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-semibold tracking-[-0.01em]">
                                  {slot.subjects?.short_name ||
                                    slot.subjects?.name ||
                                    'Subject'}
                                </span>
                                {slot.subjects?.type &&
                                  slot.subjects.type !== 'lecture' && (
                                    <span className="font-mono text-[10px] uppercase text-[var(--muted)]">
                                      · {slot.subjects.type}
                                    </span>
                                  )}
                                {slot.batch && (
                                  <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                                    · {slot.batch}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 mt-1 font-mono text-[11px] text-[var(--muted)] tabular">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatTime(slot.start_time)} –{' '}
                                  {formatTime(slot.end_time)}
                                </span>
                                {slot.room && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {slot.room}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isRep && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEdit(slot)}
                                  title="Edit slot"
                                  className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.9] transition-all touch-manipulation cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteTimetableSlot(classId, slot.id)
                                  }
                                  title="Delete slot"
                                  className="p-1.5 rounded-lg text-[var(--muted)] hover:text-red-500 hover:bg-red-500/10 active:scale-[0.9] transition-all touch-manipulation cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}