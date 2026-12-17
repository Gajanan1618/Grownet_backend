import { createApp } from './app.js'
import { env } from './config/env.js'
import { pool, runMigrations } from './lib/db.js'

await runMigrations()

const app = createApp()

const server = app.listen(env.port, () => {
  console.log(`GrowNet API listening on http://localhost:${env.port}`)
  console.log(`Demo mode: ${env.demoMode ? 'ON (OTPs are returned in the response)' : 'OFF'}`)
})

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`)
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
