import { connectDatabase, demoRoster, rosterId } from './roster.js'

const { client, database } = await connectDatabase()
try {
  const result = await database.collection('rosters').updateOne(
    { _id: rosterId },
    { $setOnInsert: demoRoster() },
    { upsert: true },
  )
  console.log(result.upsertedCount ? 'Demo roster created.' : 'Demo roster already exists.')
} finally {
  await client.close()
}
