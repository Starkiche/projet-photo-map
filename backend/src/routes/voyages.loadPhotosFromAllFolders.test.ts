import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))

const { voyagesRoutes } = await import('./voyages.js')

function fakeRes(): Response {
  return { json: vi.fn() } as unknown as Response
}

describe('voyagesRoutes.loadPhotosFromAllFolders', () => {
  beforeEach(() => {
    queryMock.mockReset()
    queryMock.mockResolvedValue({ rows: [] })
  })

  it('does not restrict to home-page photos by default', async () => {
    const req = { query: {}, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('isDisplayedOnHomePage')
  })

  it('restricts the query to isDisplayedOnHomePage when onHomePage=true, avoiding a full-library fetch', async () => {
    const req = { query: { onHomePage: 'true' }, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    expect(queryMock).toHaveBeenCalledTimes(1)
    const [sql] = queryMock.mock.calls[0]
    expect(sql).toContain('"isDisplayedOnHomePage" = true')
  })

  it('ignores any other value for onHomePage (only the literal "true" opts in)', async () => {
    const req = { query: { onHomePage: 'yes' }, userId: '7' } as unknown as AuthRequest
    await voyagesRoutes.loadPhotosFromAllFolders(req, fakeRes())

    const [sql] = queryMock.mock.calls[0]
    expect(sql).not.toContain('isDisplayedOnHomePage')
  })
})
