import { MongoClient } from 'mongodb'

export const rosterId = 'demo-week'

export function demoRoster() {
  return {
    _id: rosterId,
    revision: 0,
    weekStart: '2027-01-11',
    shifts: [
      { id: 'mon', date: '2027-01-11', time: '08:00–14:00', role: 'Opening', employee: 'Asha' },
      { id: 'tue', date: '2027-01-12', time: '08:00–14:00', role: 'Opening', employee: 'Neha' },
      { id: 'wed', date: '2027-01-13', time: '08:00–14:00', role: 'Opening', employee: 'Riya' },
      { id: 'thu', date: '2027-01-14', time: '08:00–14:00', role: 'Opening', employee: 'Dev' },
      { id: 'fri', date: '2027-01-15', time: '08:00–14:00', role: 'Opening', employee: 'Mira' },
    ],
    requests: [],
    history: [],
  }
}

export async function connectDatabase() {
  const client = new MongoClient(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    serverSelectionTimeoutMS: 5000,
  })
  await client.connect()
  const database = client.db(process.env.MONGODB_DATABASE ?? 'shift_swap')
  return { client, database }
}
