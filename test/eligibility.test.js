import assert from 'node:assert/strict'
import test from 'node:test'
import { reviewMatches } from '../server/eligibility.js'
import { demoRoster } from '../server/roster.js'

const optionFor = (options, employee) =>
  options.find(option => option.moves.some(move => move.employee === employee))

test('explains both blocked exchanges and identifies the eligible three-person swap', () => {
  const options = reviewMatches(demoRoster({ comparison: true }))
  assert.equal(options.length, 3)
  assert.deepEqual(optionFor(options, 'Mira').blockers.map(blocker => blocker.code), ['MISSING_QUALIFICATION'])
  assert.deepEqual(optionFor(options, 'Dev').blockers.map(blocker => blocker.conflictShiftId), ['tue-lead'])
  assert.deepEqual(optionFor(options, 'Riya').blockers, [])
})

test('allows back-to-back shifts and ignores shifts given up in the exchange', () => {
  const roster = demoRoster({ comparison: true })
  const lead = roster.shifts.find(shift => shift.id === 'tue-lead')
  lead.startTime = '14:00'
  // Dev and Neha give up simultaneous shifts at different stations.
  roster.shifts.find(shift => shift.id === 'thu').date = lead.date
  assert.deepEqual(optionFor(reviewMatches(roster), 'Dev').blockers, [])
})

test('keeps earlier rosters usable and checks overlapping display-time ranges', () => {
  const roster = demoRoster({ comparison: true })
  delete roster.staff
  roster.shifts = roster.shifts.map(({ startTime, endTime, requiredRole, ...shift }) => ({
    ...shift, role: requiredRole, time: `${startTime}–${endTime}`,
  }))
  const options = reviewMatches(roster)
  assert.deepEqual(optionFor(options, 'Mira').blockers, [])
  assert.equal(optionFor(options, 'Dev').blockers[0].code, 'SHIFT_OVERLAP')
})

test('does not suggest a trade between two shifts owned by the same employee', () => {
  const roster = demoRoster()
  roster.requests = [
    { offeredShiftId: 'thu', acceptableShiftIds: ['tue-lead'] },
    { offeredShiftId: 'tue-lead', acceptableShiftIds: ['thu'] },
  ]
  assert.deepEqual(reviewMatches(roster), [])
})
