import type { Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthRequest } from '../middleware/auth.js'
import type { AddressRow } from './addresses.js'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { addressesRoutes } = await import('./addresses.js')

function fakeRes(): Response {
  return { json: vi.fn() } as unknown as Response
}

function fakeAddressRow(id: number): AddressRow {
  return {
    id,
    typeOfAdress: '[]',
    title: `Address ${id}`,
    pointsForts: '[]',
    locationName: 'Somewhere',
    country: 'France',
    city: null,
    latitude: 0,
    longitude: 0,
    mainPicSrc: '',
    additionalPicsSrc: '[]',
    description: '',
    googleMapsLink: '',
    webSiteLink: null,
    noteConsomables: null,
    noteLieu: null,
    user_id: 1,
    visibility: 'public',
    isTopAddress: false
  }
}

describe('addressesRoutes.getAll — linked photos scoping', () => {
  beforeEach(() => {
    queryMock.mockReset()
  })

  it('scopes the linked-photos query to the addresses actually returned, not the whole table', async () => {
    queryMock
      .mockResolvedValueOnce({ rows: [fakeAddressRow(1), fakeAddressRow(2)] })
      .mockResolvedValueOnce({ rows: [{ linked_address_id: 1, url: 'https://pub-test.r2.dev/photos/voyages/x/a.webp' }] })

    const req = { query: {} } as unknown as AuthRequest
    const res = fakeRes()
    await addressesRoutes.getAll(req, res)

    expect(queryMock).toHaveBeenCalledTimes(2)
    const [linkedSql, linkedParams] = queryMock.mock.calls[1]
    expect(linkedSql).toContain('linked_address_id = ANY($1)')
    expect(linkedParams).toEqual([[1, 2]])

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({ id: 1, linkedVoyagePhotos: ['https://pub-test.r2.dev/photos/voyages/x/a.webp'] }),
      expect.objectContaining({ id: 2, linkedVoyagePhotos: [] })
    ])
  })

  it('skips the linked-photos query entirely when there are no addresses to show', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] })

    const req = { query: {} } as unknown as AuthRequest
    const res = fakeRes()
    await addressesRoutes.getAll(req, res)

    expect(queryMock).toHaveBeenCalledTimes(1)
    expect(res.json).toHaveBeenCalledWith([])
  })
})
