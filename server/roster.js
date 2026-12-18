import { MongoClient } from 'mongodb'

export const rosterId = 'demo-week'

export function demoRoster({ comparison = false } = {}) {
  return {
    _id: rosterId,
    revision: 0,
    weekStart: '2027-01-11',
    staff: [
      { name: 'Asha', qualifications: ['Register'] },
      { name: 'Neha', qualifications: ['Register', 'Espresso Bar'] },
      { name: 'Riya', qualifications: ['Register', 'Espresso Bar'] },
      { name: 'Dev', qualifications: ['Espresso Bar', 'Shift Lead'] },
      { name: 'Mira', qualifications: ['Register'] },
    ],
    shifts: [
      { id: 'mon', date: '2027-01-11', startTime: '08:00', endTime: '14:00', requiredRole: 'Register', employee: 'Asha' },
      { id: 'tue', date: '2027-01-12', startTime: '08:00', endTime: '14:00', requiredRole: 'Espresso Bar', employee: 'Neha' },
      { id: 'tue-lead', date: '2027-01-12', startTime: '12:00', endTime: '16:00', requiredRole: 'Shift Lead', employee: 'Dev' },
      { id: 'wed', date: '2027-01-13', startTime: '08:00', endTime: '14:00', requiredRole: 'Register', employee: 'Riya' },
      { id: 'thu', date: '2027-01-14', startTime: '08:00', endTime: '14:00', requiredRole: 'Espresso Bar', employee: 'Dev' },
      { id: 'fri', date: '2027-01-15', startTime: '08:00', endTime: '14:00', requiredRole: 'Register', employee: 'Mira' },
    ],
    requests: comparison ? [
      { id: 'demo-asha', offeredShiftId: 'mon', acceptableShiftIds: ['wed'] },
      { id: 'demo-neha', offeredShiftId: 'tue', acceptableShiftIds: ['mon', 'thu', 'fri'] },
      { id: 'demo-riya', offeredShiftId: 'wed', acceptableShiftIds: ['tue'] },
      { id: 'demo-dev', offeredShiftId: 'thu', acceptableShiftIds: ['tue'] },
      { id: 'demo-mira', offeredShiftId: 'fri', acceptableShiftIds: ['tue'] },
    ] : [],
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
