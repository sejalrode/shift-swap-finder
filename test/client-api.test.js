import assert from 'node:assert/strict'
import test from 'node:test'
import { api } from '../client/src/api.js'

test('handles an HTML error page and preserves its HTTP status', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>Bad gateway</html>', {
    status: 502,
    headers: { 'Content-Type': 'text/html' },
  }))
  await assert.rejects(api('requests', 'POST', { offeredShiftId: 'mon' }), {
    message: 'The request failed. Please try again.',
    status: 502,
  })
})

test('preserves an Express validation message and its HTTP status', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(
    { error: 'This swap is no longer available.' },
    { status: 409 },
  ))
  await assert.rejects(api('swaps', 'POST', {}), {
    message: 'This swap is no longer available.',
    status: 409,
  })
})

test('rejects an HTML success response instead of treating it as roster data', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>Unexpected page</html>'))
  await assert.rejects(api('roster'), {
    message: 'The request failed. Please try again.',
    status: 200,
  })
})

test('returns JSON for a successful roster response', async t => {
  const roster = { shifts: [], matches: [] }
  t.mock.method(globalThis, 'fetch', async () => Response.json(roster))
  assert.deepEqual(await api('roster'), roster)
})
