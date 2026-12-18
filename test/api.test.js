import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { createApp } from '../server/app.js'
import { connectDatabase, demoRoster, rosterId } from '../server/roster.js'

async function startTestRoster(t, roster) {
  const { client, database } = await connectDatabase()
  const collection = database.collection(`swap_test_${randomUUID()}`)
  let server
  t.after(async () => {
    try {
      if (server) await new Promise(resolve => server.close(resolve))
      await collection.drop()
    } finally {
      await client.close()
    }
  })
  await collection.insertOne(roster)
  server = createApp(collection).listen(0, '127.0.0.1')
  await once(server, 'listening')

  async function call(path, method = 'GET', payload) {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      method,
      headers: payload ? { 'Content-Type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    })
    return { status: result.status, body: await result.json() }
  }

  return { call, collection }
}

test('request and approval workflow against MongoDB', async t => {
  const { call, collection } = await startTestRoster(t, demoRoster())

  assert.equal((await call('roster')).body.shifts.length, 6)
  assert.equal((await call('missing')).status, 404)
  for (const [offer, accept] of [['bogus', 'mon'], ['tue', 'tue'], ['thu', 'tue-lead']]) {
    assert.equal((await call('requests', 'POST', {
      offeredShiftId: offer, acceptableShiftIds: [accept],
    })).status, 400)
  }
  for (const [offer, accept] of [['mon', 'wed'], ['tue', 'mon'], ['wed', 'tue']]) {
    assert.equal((await call('requests', 'POST', {
      offeredShiftId: offer, acceptableShiftIds: [accept],
    })).status, 201)
  }
  assert.equal((await call('requests', 'POST', {
    offeredShiftId: 'mon', acceptableShiftIds: ['thu'],
  })).status, 409)

  const { body } = await call('matches')
  const approval = { matchId: body.matches[0].id, revision: body.revision, confirmed: true }
  assert.equal((await call('swaps', 'POST', { ...approval, confirmed: false })).status, 400)
  const approvals = await Promise.all([call('swaps', 'POST', approval), call('swaps', 'POST', approval)])
  assert.deepEqual(approvals.map(result => result.status).sort(), [201, 409])

  const saved = await collection.findOne({ _id: rosterId })
  assert.equal(saved.history.length, 1)
  assert.equal(saved.requests.length, 0)
  assert.deepEqual(saved.shifts.map(shift => shift.employee), ['Neha', 'Riya', 'Dev', 'Asha', 'Dev', 'Mira'])
  assert.equal((await call('roster')).body.history[0].id, saved.history[0].id)
  await t.test('rejects a missing match even with the current roster revision', async () => {
    const current = await call('matches')
    assert.equal(current.status, 200)
    assert.deepEqual(current.body.matches, [])

    const unavailable = await call('swaps', 'POST', { ...approval, revision: current.body.revision })
    assert.equal(unavailable.status, 409)
    assert.deepEqual(unavailable.body, { error: 'This swap is no longer available.' })
    assert.deepEqual(await collection.findOne({ _id: rosterId }), saved)
  })

  const opened = await call('requests', 'POST', { offeredShiftId: 'thu', acceptableShiftIds: ['fri'] })
  const [withdrawn] = opened.body.requests
  assert.equal((await call(`requests/${withdrawn.id}`, 'DELETE')).status, 200)
  assert.equal((await call(`requests/${withdrawn.id}`, 'DELETE')).status, 404)
  assert.deepEqual((await call('roster')).body.requests, [])
})


test('blocks unsafe approvals and applies the eligible three-person swap', async t => {
  const original = demoRoster({ comparison: true })
  const { call, collection } = await startTestRoster(t, original)
  const { body } = await call('matches')
  assert.equal(body.matches.length, 3)

  for (const [employee, code] of [['Mira', 'MISSING_QUALIFICATION'], ['Dev', 'SHIFT_OVERLAP']]) {
    const option = body.matches.find(match => match.moves.some(move => move.employee === employee))
    const denied = await call('swaps', 'POST', {
      matchId: option.id, revision: body.revision, confirmed: true,
    })
    assert.equal(denied.status, 409)
    assert.equal(denied.body.blockers[0].employee, employee)
    assert.equal(denied.body.blockers[0].code, code)
    assert.deepEqual(await collection.findOne({ _id: rosterId }), original)
  }

  const ready = body.matches.find(match => match.blockers.length === 0)
  const approved = await call('swaps', 'POST', {
    matchId: ready.id, revision: body.revision, confirmed: true,
  })
  assert.equal(approved.status, 201)
  const saved = await collection.findOne({ _id: rosterId })
  assert.equal(saved.revision, 1)
  assert.equal(saved.history.length, 1)
  assert.deepEqual(saved.shifts.map(shift => shift.employee), ['Neha', 'Riya', 'Dev', 'Asha', 'Dev', 'Mira'])
  assert.deepEqual(saved.requests.map(request => request.id), ['demo-dev', 'demo-mira'])
  assert.deepEqual(approved.body.matches, [])
})
