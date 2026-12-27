export type RawAttendanceEntry = {
  subjectName: string // short_name || name
  status: 'present' | 'absent'
}

export type GroupedSubjectStat = {
  key: string
  name: string
  present: number
  absent: number
  total: number
  pct: number
}

/**
 * Maps raw subject names (uppercase) to their clubbed display group.
 * Theory, Lab, and Tutorial already share the same name (e.g. BEE, CP, M1),
 * so they automatically club together.
 */
const SUBJECT_GROUP_ALIASES: Record<string, string> = {
  CAD: 'EVL / CAD',
  EVL: 'EVL / CAD',
  'ES-C': 'ES (C + P)',
  'ES-P': 'ES (C + P)',
}

export function getSubjectGroupName(rawName: string): string {
  const normalized = rawName.trim().toUpperCase()
  return SUBJECT_GROUP_ALIASES[normalized] || normalized
}

export function calculateGroupedAttendance(entries: RawAttendanceEntry[]) {
  const map = new Map<string, { name: string; present: number; absent: number; total: number }>()

  let totalPresent = 0
  let totalAbsent = 0

  for (const e of entries) {
    const groupName = getSubjectGroupName(e.subjectName)
    if (!map.has(groupName)) {
      map.set(groupName, { name: groupName, present: 0, absent: 0, total: 0 })
    }
    const g = map.get(groupName)!
    g.total += 1
    if (e.status === 'present') {
      g.present += 1
      totalPresent += 1
    } else {
      g.absent += 1
      totalAbsent += 1
    }
  }

  const subjects: GroupedSubjectStat[] = Array.from(map.values())
    .map((s) => ({
      key: s.name,
      name: s.name,
      present: s.present,
      absent: s.absent,
      total: s.total,
      pct: s.total > 0 ? Math.round((s.present / s.total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  // Overall = average of individual clubbed subject percentages
  const overallPct =
    subjects.length > 0
      ? Math.round(
          (subjects.reduce((sum, s) => sum + (s.present / s.total) * 100, 0) /
            subjects.length) *
            10
        ) / 10
      : 0

  return {
    subjects,
    overallPct,
    totalPresent,
    totalAbsent,
    overallTotal: totalPresent + totalAbsent,
  }
}