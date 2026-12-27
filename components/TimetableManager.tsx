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
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setSubjectsOpen((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between gap-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors touch-manipulation cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-zinc-500" />
            <h2 className="text-base font-semibold">Subjects</h2>
            <span className="text-xs text-zinc-400">({subjects.length})</span>
          </div>
          {subjectsOpen ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {subjectsOpen && (
          <div className="px-6 pb-6 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            {subjects.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
                No subjects added yet.{isRep ? ' Add your first subject below.' : ''}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 mb-5">
                {subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-1.5 text-sm"
                  >
                    <span className="font-medium">{sub.name}</span>
                    {sub.short_name && sub.short_name !== sub.name && (
                      <span className="text-xs text-zinc-400">({sub.short_name})</span>
                    )}
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                      {sub.type}
                    </span>
                    {isRep && (
                      <button
                        type="button"
                        onClick={() => deleteSubject(classId, sub.id)}
                        title="Delete subject"
                        className="p-1 rounded-md text-zinc-400 hover:text-red-500 active:scale-[0.9] active:bg-red-50 dark:active:bg-red-950/40 transition-all touch-manipulation cursor-pointer"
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
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-4 border-t border-zinc-100 dark:border-zinc-800"
              >
                <input
                  name="name"
                  required
                  placeholder="Subject name (e.g. Engg Maths II)"
                  className="sm:col-span-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
                />
                <input
                  name="shortName"
                  placeholder="Short (e.g. EM-II)"
                  className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-900 dark:focus:border-zinc-400"
                />
                <div className="flex gap-2">
                  <select
                    name="type"
                    defaultValue="lecture"
                    className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-sm outline-none"
                  >
                    <option value="lecture">Lecture</option>
                    <option value="lab">Lab</option>
                    <option value="tutorial">Tutorial</option>
                  </select>
                  <button
                    type="submit"
                    disabled={subLoading}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3 py-2 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.96] active:opacity-90 transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
                  >
                    {subLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add
                  </button>
                </div>
                {subError && <p className="sm:col-span-4 text-xs text-red-500">{subError}</p>}
              </form>
            )}
          </div>
        )}
      </section>

      {/* Add Timetable Slot Form (CR only) */}
      {isRep && subjects.length > 0 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
          <h2 className="text-base font-semibold mb-4">Add weekly lecture slot</h2>
          <form action={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <select
              name="subjectId"
              required
              className="sm:col-span-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm outline-none"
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
              className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm outline-none"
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
              className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none"
            />
            <input
              name="endTime"
              type="time"
              required
              className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none"
            />

            <button
              type="submit"
              disabled={slotLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3 py-2 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-[0.96] active:opacity-90 transition-all touch-manipulation disabled:opacity-60 cursor-pointer"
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
              className="sm:col-span-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none"
            />
            <input
              name="batch"
              placeholder="Lab batch (optional, leave blank for whole class)"
              className="sm:col-span-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm outline-none"
            />

            {slotError && <p className="sm:col-span-6 text-xs text-red-500">{slotError}</p>}
          </form>
        </section>
      )}

      {/* Weekly Timetable Display */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Weekly timetable</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAYS.map((day) => {
            const daySlots = slots
              .filter((s) => s.day_of_week === day.id)
              .sort((a, b) => a.start_time.localeCompare(b.start_time))

            return (
              <div
                key={day.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4"
              >
                <h3 className="text-sm font-semibold mb-3 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                  {day.label}
                </h3>

                {daySlots.length === 0 ? (
                  <p className="text-xs text-zinc-400">No lectures scheduled</p>
                ) : (
                  <div className="space-y-2">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 p-3 flex items-start justify-between gap-2"
                      >
                        {editingId === slot.id ? (
                          <div className="space-y-2 w-full">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={editForm.subjectId}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, subjectId: e.target.value })
                                }
                                className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 outline-none"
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
                                  setEditForm({ ...editForm, room: e.target.value })
                                }
                                className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="time"
                                value={editForm.startTime}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, startTime: e.target.value })
                                }
                                className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 outline-none"
                              />
                              <input
                                type="time"
                                value={editForm.endTime}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, endTime: e.target.value })
                                }
                                className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 outline-none"
                              />
                              <input
                                type="text"
                                placeholder="Batch (1, 2...)"
                                value={editForm.batch}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, batch: e.target.value })
                                }
                                className="text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 outline-none"
                              />
                            </div>
                            {editError && (
                              <p className="text-[11px] text-red-500">{editError}</p>
                            )}
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-[0.95] active:bg-zinc-200 dark:active:bg-zinc-700 transition-all touch-manipulation cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" /> Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => saveEdit(slot.id)}
                                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 active:scale-[0.95] active:opacity-80 transition-all touch-manipulation disabled:opacity-50 cursor-pointer"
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
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-medium">
                                  {slot.subjects?.short_name ||
                                    slot.subjects?.name ||
                                    'Subject'}
                                </span>
                                {slot.subjects?.type !== 'lecture' && (
                                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                                    {slot.subjects?.type}
                                  </span>
                                )}
                                {slot.batch && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                                    {slot.batch}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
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
                                  className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 active:scale-[0.9] active:bg-zinc-200 dark:active:bg-zinc-700 transition-all touch-manipulation cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteTimetableSlot(classId, slot.id)}
                                  title="Delete slot"
                                  className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 active:scale-[0.9] active:bg-red-50 dark:active:bg-red-950/40 transition-all touch-manipulation cursor-pointer"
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