import assert from 'node:assert/strict'
import test from 'node:test'
import { findMatches } from '../server/matching.js'
import { demoRoster } from '../server/roster.js'

const { shifts } = demoRoster()
const request = (offeredShiftId, ...acceptableShiftIds) => ({ offeredShiftId, acceptableShiftIds })

test('finds each direct swap once', () => {
  const matches = findMatches(shifts, [request('mon', 'tue'), request('tue', 'mon')])
  assert.deepEqual(matches.map(match => match.id), ['mon>tue|tue>mon'])
})

test('finds the expected three-person assignments', () => {
  const matches = findMatches(shifts, [request('mon', 'wed'), request('tue', 'mon'), request('wed', 'tue')])
  assert.equal(matches.length, 1)
  assert.deepEqual(Object.fromEntries(matches[0].moves.map(move => [move.employee, move.to])), {
    Asha: 'wed', Neha: 'mon', Riya: 'tue',
  })
})

test('ignores incomplete chains and unrequested shifts', () => {
  assert.deepEqual(findMatches(shifts, [request('mon', 'tue'), request('tue', 'fri')]), [])
})

test('finds direct swaps without extending them into an invalid three-person cycle', () => {
  const matches = findMatches(shifts, [
    request('mon', 'tue', 'wed'), request('tue', 'mon'), request('wed', 'mon'),
  ])
  assert.deepEqual(matches.map(match => match.id), [
    'mon>tue|tue>mon',
    'mon>wed|wed>mon',
  ])
})

test('keeps both valid three-person arrangements distinct', () => {
  const matches = findMatches(shifts, [
    request('mon', 'tue', 'wed'), request('tue', 'mon', 'wed'), request('wed', 'mon', 'tue'),
  ])
  assert.equal(matches.filter(match => match.moves.length === 3).length, 2)
  assert.equal(matches.filter(match => match.moves.length === 2).length, 3)
})
