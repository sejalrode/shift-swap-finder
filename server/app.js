import express from 'express'
import { randomUUID } from 'node:crypto'
import { reviewMatches } from './eligibility.js'
import { rosterId } from './roster.js'

class ApiError extends Error {
  constructor(status, message, blockers) {
    super(message)
    this.status = status
    this.blockers = blockers
  }
}

export function createApp(rosters, staticDir) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '32kb' }))
  const api = express.Router()

  async function getRoster() {
    const roster = await rosters.findOne({ _id: rosterId })
    if (!roster) throw new ApiError(404, 'The demo roster is missing. Run npm run seed first.')
    return roster
  }

  async function updateRoster(roster, changes) {
    const updated = await rosters.findOneAndUpdate(
      { _id: roster._id, revision: roster.revision },
      { $set: changes, $inc: { revision: 1 } },
      { returnDocument: 'after' },
    )
    if (!updated) throw new ApiError(409, 'The roster changed. Refresh and try again.')
    return updated
  }

  function rosterView(roster) {
    return { ...roster, matches: reviewMatches(roster) }
  }

  api.get('/roster', async (_req, res) => {
    res.json(rosterView(await getRoster()))
  })

  api.post('/requests', async (req, res) => {
    const { offeredShiftId, acceptableShiftIds } = req.body ?? {}
    if (typeof offeredShiftId !== 'string' || !Array.isArray(acceptableShiftIds)
      || !acceptableShiftIds.length || acceptableShiftIds.some(id => typeof id !== 'string')) {
      throw new ApiError(400, 'Select an offered shift and at least one acceptable shift.')
    }

    const roster = await getRoster()
    const shiftsById = new Map(roster.shifts.map(shift => [shift.id, shift]))
    const offered = shiftsById.get(offeredShiftId)
    if (!offered || acceptableShiftIds.some(id => !shiftsById.has(id)
      || shiftsById.get(id).employee === offered.employee)) {
      throw new ApiError(400, 'Choose shifts assigned to someone else on this roster.')
    }
    if (roster.requests.some(request => request.offeredShiftId === offeredShiftId)) {
      throw new ApiError(409, 'This shift already has an open swap request.')
    }

    const request = {
      id: randomUUID(),
      offeredShiftId,
      acceptableShiftIds: [...new Set(acceptableShiftIds)],
    }
    const updated = await updateRoster(roster, { requests: [...roster.requests, request] })
    res.status(201).json(rosterView(updated))
  })

  api.delete('/requests/:id', async (req, res) => {
    const roster = await getRoster()
    const requests = roster.requests.filter(request => request.id !== req.params.id)
    if (requests.length === roster.requests.length) {
      throw new ApiError(404, 'This swap request is no longer open.')
    }
    res.json(rosterView(await updateRoster(roster, { requests })))
  })

  api.get('/matches', async (_req, res) => {
    const roster = await getRoster()
    res.json({ revision: roster.revision, matches: reviewMatches(roster) })
  })

  api.post('/swaps', async (req, res) => {
    const { matchId, revision, confirmed } = req.body ?? {}
    if (typeof matchId !== 'string' || !Number.isSafeInteger(revision) || confirmed !== true) {
      throw new ApiError(400, 'Select a match and confirm that everyone has agreed.')
    }

    const roster = await getRoster()
    if (revision !== roster.revision) {
      throw new ApiError(409, 'The roster changed. Refresh the matches and review the swap again.')
    }
    const match = reviewMatches(roster).find(candidate => candidate.id === matchId)
    if (!match) throw new ApiError(409, 'This swap is no longer available.')
    if (match.blockers.length) throw new ApiError(409, match.blockers[0].message, match.blockers)

    const assignments = new Map(match.moves.map(move => [move.to, move.employee]))
    const shifts = roster.shifts.map(shift => assignments.has(shift.id)
      ? { ...shift, employee: assignments.get(shift.id) }
      : shift)
    const requests = roster.requests.filter(request => !assignments.has(request.offeredShiftId))
    const history = [
      { id: randomUUID(), appliedAt: new Date().toISOString(), moves: match.moves },
      ...roster.history,
    ]
    res.status(201).json(rosterView(await updateRoster(roster, { shifts, requests, history })))
  })

  api.use((_req, _res, next) => next(new ApiError(404, 'API route not found.')))
  app.use('/api', api)
  if (staticDir) app.use(express.static(staticDir))

  app.use((error, _req, res, _next) => {
    if (error instanceof ApiError) {
      const details = error.blockers ? { blockers: error.blockers } : {}
      return res.status(error.status).json({ error: error.message, ...details })
    }
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Send valid JSON.' })
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' })
    console.error(error)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  })
  return app
}
