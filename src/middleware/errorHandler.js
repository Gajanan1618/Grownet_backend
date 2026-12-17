export function notFoundHandler(req, res) {
  res.status(404).json({ error: `No route: ${req.method} ${req.path}` })
}

export function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Upload is too large — please use smaller photos (max 8MB)' })
  }

  console.error(err) // structured logging (Sentry, etc.) plugs in right here in production

  if (err.code === '23505') {
    // Postgres unique_violation
    return res.status(409).json({ error: 'A record with this value already exists' })
  }

  const status = err.status || 500
  const message = status === 500 ? 'Something went wrong on our end' : err.message
  res.status(status).json({ error: message })
}
