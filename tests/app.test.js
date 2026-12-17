import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Duplex } from 'node:stream'
import { createApp } from '../src/app.js'
import { signToken, verifyToken } from '../src/services/token.service.js'

/**
 * Invokes an Express app in-memory without binding a TCP port, so tests run
 * fast and deterministically in restricted environments.
 */
function invokeApp(app, { method = 'GET', url = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const rawBody = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)
    const socket = new Duplex({
      read() {
        if (rawBody) this.push(rawBody)
        this.push(null)
      },
      write(_chunk, _enc, cb) {
        cb()
      },
    })
    socket.remoteAddress = '127.0.0.1'

    const req = new http.IncomingMessage(socket)
    req.method = method
    req.url = url
    req.headers = {
      host: 'localhost',
      ...(rawBody ? { 'content-length': String(Buffer.byteLength(rawBody)) } : {}),
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    }
    if (rawBody) {
      req.push(rawBody)
    }
    req.push(null)

    const res = new http.ServerResponse(req)
    const chunks = []
    const origWrite = res.write.bind(res)
    const origEnd = res.end.bind(res)

    res.write = (chunk, enc, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc))
      return origWrite(chunk, enc, cb)
    }
    res.end = (chunk, enc, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc))
      const result = origEnd(chunk, enc, cb)
      const text = Buffer.concat(chunks).toString('utf8')
      let json = null
      try {
        json = JSON.parse(text)
      } catch {
        // non-JSON response
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text,
        json,
      })
      return result
    }

    res.on('error', reject)
    app(req, res)
  })
}

describe('Token Service', () => {
  it('signs and verifies JWT payload', () => {
    const token = signToken({ id: 'user-1', phone: '9876543210' })
    const decoded = verifyToken(token)
    assert.equal(decoded.sub, 'user-1')
    assert.equal(decoded.phone, '9876543210')
  })

  it('throws for tampered or invalid token', () => {
    assert.throws(() => verifyToken('invalid.jwt.token'))
  })
})

describe('Express App HTTP & Security', () => {
  it('returns 200 on /health when DB is connected and includes security headers', async () => {
    const app = createApp({ checkHealth: async () => {} })
    const res = await invokeApp(app, { method: 'GET', url: '/health' })
    assert.equal(res.status, 200)
    assert.deepEqual(res.json, { ok: true, db: 'connected' })
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(res.headers['x-frame-options'], 'DENY')
    assert.equal(res.headers['x-powered-by'], undefined)
  })

  it('returns 503 on /health when DB is unreachable', async () => {
    const app = createApp({
      checkHealth: async () => {
        throw new Error('DB down')
      },
    })
    const res = await invokeApp(app, { method: 'GET', url: '/health' })
    assert.equal(res.status, 503)
    assert.deepEqual(res.json, { ok: false, db: 'disconnected' })
  })

  it('returns 400 on malformed JSON and 404 on unknown routes', async () => {
    const app = createApp({ checkHealth: async () => {} })

    const badJson = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/send-otp',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    })
    assert.equal(badJson.status, 400)
    assert.match(badJson.json.error, /Invalid JSON/i)

    const missing = await invokeApp(app, { method: 'GET', url: '/api/nonexistent' })
    assert.equal(missing.status, 404)
  })

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const app = createApp({ checkHealth: async () => {} })
    const protectedEndpoints = [
      ['GET', '/api/auth/me'],
      ['PATCH', '/api/users/me'],
      ['POST', '/api/listings'],
      ['PATCH', '/api/listings/123'],
      ['DELETE', '/api/listings/123'],
      ['POST', '/api/requirements'],
      ['PATCH', '/api/requirements/123'],
      ['DELETE', '/api/requirements/123'],
      ['GET', '/api/offers'],
      ['PATCH', '/api/offers/123'],
    ]

    for (const [method, url] of protectedEndpoints) {
      const res = await invokeApp(app, { method, url })
      assert.equal(res.status, 401, `${method} ${url} should require auth`)
    }
  })

  it('validates request payloads before hitting DB on auth routes', async () => {
    const app = createApp({ checkHealth: async () => {} })
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/send-otp',
      headers: { 'Content-Type': 'application/json' },
      body: { phone: '123' },
    })
    assert.equal(res.status, 400)
    assert.equal(res.json.error, 'Validation failed')
  })
})
