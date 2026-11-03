import express from 'express'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loginAccountLimiter, loginIpLimiter } from './rateLimits.js'

// Vrai serveur Express de test : la route de connexion échoue (401) sauf pour le bon mot de passe.
let base = ''
let close: () => void = () => {}

beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.post('/login', loginIpLimiter, loginAccountLimiter, (req, res) => {
    if (req.body.password === 'good') res.json({ ok: true })
    else res.status(401).json({ error: 'Invalid credentials' })
  })
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  close = () => server.close()
})

afterAll(() => close())

const login = (username: string, password: string) =>
  fetch(`${base}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })

describe('login rate limits', () => {
  it('blocks an account after 8 failed attempts, with a reason and a delay', async () => {
    for (let i = 0; i < 8; i++) expect((await login('victim', 'bad')).status).toBe(401)
    const blocked = await login('Victim', 'bad') // même compte, casse différente
    expect(blocked.status).toBe(429)
    const body = (await blocked.json()) as { reason: string; retryAfterSeconds: number }
    expect(body.reason).toBe('too_many_attempts')
    expect(body.retryAfterSeconds).toBeGreaterThan(0)
    // Même le bon mot de passe attend la fin du délai.
    expect((await login('victim', 'good')).status).toBe(429)
  })

  it('does not count successful logins', async () => {
    for (let i = 0; i < 12; i++) expect((await login('regular', 'good')).status).toBe(200)
  })

  it('limits each account separately', async () => {
    expect((await login('someone-else', 'bad')).status).toBe(401)
  })
})
