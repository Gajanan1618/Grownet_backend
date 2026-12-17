import 'express-async-errors'
import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import { env } from './config/env.js'
import { checkDbHealth } from './lib/db.js'
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js'

import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/users.routes.js'
import listingRoutes from './routes/listings.routes.js'
import requirementRoutes from './routes/requirements.routes.js'
import offerRoutes from './routes/offers.routes.js'

export function createApp({ checkHealth = checkDbHealth } = {}) {
  const app = express()

  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    next()
  })

  app.use(cors({ origin: env.corsOrigins }))
  app.use(express.json({ limit: '8mb' })) // photos arrive as base64 — bump the default 100kb limit
  app.use(morgan(env.isProduction ? 'combined' : 'dev'))

  app.get('/health', async (req, res) => {
    try {
      await checkHealth()
      res.json({ ok: true, db: 'connected' })
    } catch {
      res.status(503).json({ ok: false, db: 'disconnected' })
    }
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/listings', listingRoutes)
  app.use('/api/requirements', requirementRoutes)
  app.use('/api/offers', offerRoutes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
