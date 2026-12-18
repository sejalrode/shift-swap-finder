export function findMatches(shifts, requests) {
  const shiftsById = new Map(shifts.map(shift => [shift.id, shift]))
  const requestsByShift = new Map(requests.map(request => [request.offeredShiftId, request]))
  const matches = new Map()

  function addMatch(cycle) {
    const moves = cycle.map((request, index) => {
      const from = shiftsById.get(request.offeredShiftId)
      const to = shiftsById.get(cycle[(index + 1) % cycle.length].offeredShiftId)
      return { employee: from.employee, from: from.id, to: to.id }
    })
    if (new Set(moves.map(move => move.employee)).size !== moves.length) return
    const id = moves.map(move => `${move.from}>${move.to}`).sort().join('|')
    matches.set(id, { id, moves })
  }

  for (const first of requests) {
    for (const secondId of first.acceptableShiftIds) {
      const second = requestsByShift.get(secondId)
      if (!second || second === first) continue

      if (second.acceptableShiftIds.includes(first.offeredShiftId)) {
        addMatch([first, second])
      }

      for (const thirdId of second.acceptableShiftIds) {
        const third = requestsByShift.get(thirdId)
        if (!third || third === first || third === second) continue
        if (third.acceptableShiftIds.includes(first.offeredShiftId)) {
          addMatch([first, second, third])
        }
      }
    }
  }

  return [...matches.values()].sort((left, right) =>
    left.moves.length - right.moves.length || left.id.localeCompare(right.id),
  )
}
