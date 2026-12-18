import { findMatches } from './matching.js'

const day = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' })

function shiftTimes(shift) {
  // Earlier rosters only stored a display range.
  return shift.startTime && shift.endTime
    ? [shift.startTime, shift.endTime]
    : shift.time.split('–')
}

function describeShift(shift) {
  const [start, end] = shiftTimes(shift)
  return `${day.format(new Date(shift.date))} ${start}–${end}`
}

function overlaps(left, right) {
  if (left.date !== right.date) return false
  const [leftStart, leftEnd] = shiftTimes(left)
  const [rightStart, rightEnd] = shiftTimes(right)
  return leftStart < rightEnd && rightStart < leftEnd
}

export function reviewMatches(roster) {
  const shiftsById = new Map(roster.shifts.map(shift => [shift.id, shift]))
  const qualifications = new Map(roster.staff?.map(person => [person.name, person.qualifications]))
  return findMatches(roster.shifts, roster.requests).map(match => {
    // A closed swap replaces every offered assignment. Check only shifts the employees keep.
    const replaced = new Set(match.moves.map(move => move.from))
    const retained = roster.shifts.filter(shift => !replaced.has(shift.id))
    const blockers = []

    for (const move of match.moves) {
      const target = shiftsById.get(move.to)
      if (target.requiredRole && !qualifications.get(move.employee)?.includes(target.requiredRole)) {
        blockers.push({
          code: 'MISSING_QUALIFICATION',
          employee: move.employee,
          shiftId: target.id,
          message: `${move.employee} needs ${target.requiredRole} training for ${describeShift(target)}.`,
        })
      }
      const conflict = retained.find(shift => shift.employee === move.employee && overlaps(target, shift))
      if (conflict) {
        blockers.push({
          code: 'SHIFT_OVERLAP',
          employee: move.employee,
          shiftId: target.id,
          conflictShiftId: conflict.id,
          message: `${move.employee} already works ${describeShift(conflict)}.`,
        })
      }
    }
    return { ...match, blockers }
  })
}
