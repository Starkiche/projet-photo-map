import { describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))

const { canMutate, isOwner } = await import('./ownership.js')

function fakeReq(overrides: Partial<AuthRequest>): AuthRequest {
  return { userId: undefined, isAdmin: false, ...overrides } as AuthRequest
}

describe('canMutate — admin bypass (deletions: album, photo, notes)', () => {
  it('allows the owner', () => {
    expect(canMutate({ user_id: 1 }, fakeReq({ userId: '1' }))).toBe(true)
  })

  it('allows an admin who is not the owner', () => {
    expect(canMutate({ user_id: 1 }, fakeReq({ userId: '2', isAdmin: true }))).toBe(true)
  })

  it('rejects a non-owner, non-admin user', () => {
    expect(canMutate({ user_id: 1 }, fakeReq({ userId: '2', isAdmin: false }))).toBe(false)
  })

  it('rejects an anonymous visitor', () => {
    expect(canMutate({ user_id: 1 }, fakeReq({ userId: undefined }))).toBe(false)
  })
})

describe('isOwner — no admin bypass (add/edit/reorder actions)', () => {
  it('allows the owner', () => {
    expect(isOwner({ user_id: 1 }, fakeReq({ userId: '1' }))).toBe(true)
  })

  it('rejects an admin who is not the owner — the key difference from canMutate', () => {
    expect(isOwner({ user_id: 1 }, fakeReq({ userId: '2', isAdmin: true }))).toBe(false)
  })

  it('rejects a non-owner, non-admin user', () => {
    expect(isOwner({ user_id: 1 }, fakeReq({ userId: '2', isAdmin: false }))).toBe(false)
  })

  it('rejects an anonymous visitor', () => {
    expect(isOwner({ user_id: 1 }, fakeReq({ userId: undefined }))).toBe(false)
  })
})
