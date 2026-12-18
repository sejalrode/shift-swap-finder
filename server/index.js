import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { connectDatabase } from './roster.js'

const { client, database } = await connectDatabase()
const port = Number(process.env.PORT ?? 4000)
const serveClient = process.argv.includes('--serve-client') || process.env.NODE_ENV === 'production'
const staticDir = serveClient
  ? fileURLToPath(new URL('../dist/', import.meta.url))
  : undefined

const server = createApp(database.collection('rosters'), staticDir)
  .listen(port, '127.0.0.1', () => console.log(`Shift Swap Finder listening on http://127.0.0.1:${port}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => client.close()))
}
