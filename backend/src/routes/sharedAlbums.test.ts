import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
vi.mock('../lib/storage.js', () => ({ deleteR2Object: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../lib/challengePhotos.js', () => ({ retireChallengePhotos: vi.fn().mockResolvedValue(undefined) }))

const { sharedAlbumsRoutes } = await import('./sharedAlbums.js')
const { canViewAlbum } = await import('../lib/sharedAlbums.js')

function fakeRes(): Response {
  return { json: vi.fn(), status: vi.fn().mockReturnThis() } as unknown as Response
}
const req = (userId: string | undefined, params: Record<string, string>, body: Record<string, unknown> = {}) =>
  ({ userId, isAdmin: false, params, body }) as unknown as AuthRequest

const album = { id: 5, folder: 'japon', title: 'Japon', user_id: 1, visibility: 'public', is_shared: true }

describe('invite', () => {
  beforeEach(() => queryMock.mockReset())

  it('refuses a private album', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ ...album, visibility: 'private' }] })
    const res = fakeRes()
    await sharedAlbumsRoutes.invite(req('1', { id: '5' }, { username: 'bob' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reason: 'private_album' }))
  })

  it('only the creator can invite', async () => {
    queryMock.mockResolvedValueOnce({ rows: [album] })
    const res = fakeRes()
    await sharedAlbumsRoutes.invite(req('2', { id: '5' }, { username: 'bob' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
  })

  it('only followers of the creator can be invited', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // invité
      .mockResolvedValueOnce({ rows: [] }) // ne suit pas le créateur
    const res = fakeRes()
    await sharedAlbumsRoutes.invite(req('1', { id: '5' }, { username: 'bob' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reason: 'not_a_follower' }))
  })

  it('caps the album at 10 members', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // invité
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // abonné du créateur
      .mockResolvedValueOnce({ rows: [{ count: '10' }] })
    const res = fakeRes()
    await sharedAlbumsRoutes.invite(req('1', { id: '5' }, { username: 'bob' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('creates a pending invitation (album not shared yet) and notifies the invitee', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // abonné du créateur
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })
      .mockResolvedValue({ rows: [], rowCount: 1 })
    const res = fakeRes()
    await sharedAlbumsRoutes.invite(req('1', { id: '5' }, { username: 'bob' }), res)
    expect(res.status).toHaveBeenCalledWith(201)
    const sqls = queryMock.mock.calls.map(([sql]) => String(sql))
    expect(sqls.some((s) => s.includes("'pending'"))).toBe(true)
    // L'album ne devient partagé qu'au premier membre qui accepte.
    expect(sqls.some((s) => s.includes('UPDATE voyages SET is_shared'))).toBe(false)
    expect(queryMock.mock.calls.some(([sql, params]) => String(sql).includes('INSERT INTO notifications') && (params as unknown[])[2] === 'album_invite')).toBe(true)
  })
})

describe('respond', () => {
  beforeEach(() => queryMock.mockReset())

  it('accepting makes the album shared (first accepted member)', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ ...album, is_shared: false }] })
      .mockResolvedValueOnce({ rows: [{ status: 'pending' }] })
      .mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await sharedAlbumsRoutes.respond(req('2', { id: '5' }, { accept: true }), res)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'accepted' }))
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining("status = 'accepted') WHERE id = $1"), [5])
  })

  it('cannot join an album that became private', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [{ ...album, visibility: 'private', is_shared: false }] })
      .mockResolvedValueOnce({ rows: [{ status: 'pending' }] })
    const res = fakeRes()
    await sharedAlbumsRoutes.respond(req('2', { id: '5' }, { accept: true }), res)
    expect(res.status).toHaveBeenCalledWith(400)
  })
})

describe('removeMember', () => {
  beforeEach(() => queryMock.mockReset())

  it('a member cannot remove someone else', async () => {
    queryMock.mockResolvedValueOnce({ rows: [album] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    const res = fakeRes()
    await sharedAlbumsRoutes.removeMember(req('2', { id: '5', username: 'carol' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
  })

  it("leaving deletes the member's photos of this album", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [album] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // le membre lui-même
      .mockResolvedValueOnce({ rows: [{ status: 'accepted' }] })
      .mockResolvedValue({ rows: [] })
    const res = fakeRes()
    await sharedAlbumsRoutes.removeMember(req('2', { id: '5', username: 'bob' }), res)
    expect(res.json).toHaveBeenCalledWith({ success: true })
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('SELECT id, "publicId"'), ['japon', 2])
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM voyage_members'), [5, 2])
  })
})

describe('saveMemberNote', () => {
  beforeEach(() => queryMock.mockReset())

  it('is reserved to accepted members', async () => {
    queryMock.mockResolvedValueOnce({ rows: [album] }).mockResolvedValueOnce({ rows: [{ status: 'pending' }] })
    const res = fakeRes()
    await sharedAlbumsRoutes.saveMemberNote(req('2', { id: '5', day: '2' }, { text: 'Super journée' }), res)
    expect(res.status).toHaveBeenCalledWith(403)
  })
})

describe('canViewAlbum', () => {
  beforeEach(() => queryMock.mockReset())

  it("lets a follower of a member see a followers-only shared album", async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [] }) // ne suit pas le créateur (canView)
      .mockResolvedValueOnce({ rows: [] }) // pas membre
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // suit un membre
    expect(await canViewAlbum({ ...album, visibility: 'followers' }, req('9', {}))).toBe(true)
  })

  it('never shows a private album to a stranger', async () => {
    queryMock.mockResolvedValue({ rows: [] })
    expect(await canViewAlbum({ ...album, visibility: 'private', is_shared: false }, req('9', {}))).toBe(false)
  })
})
