import { describe, expect, it, vi } from 'vitest'

process.env.JWT_SECRET = 'test-secret'
const query = vi.fn()
vi.mock('../db.js', () => ({ default: { query } }))

const { uploadLinksRoutes } = await import('./uploadLinks.js')
const { signScopedToken, generateToken } = await import('../middleware/auth.js')

const mockRes = () => {
  const res = { statusCode: 200, body: null as unknown, status: vi.fn(), json: vi.fn() }
  res.status.mockImplementation((code: number) => {
    res.statusCode = code
    return res
  })
  res.json.mockImplementation((body: unknown) => {
    res.body = body
    return res
  })
  return res
}

describe("Lien d'envoi de photos depuis le téléphone", () => {
  it('refuse un jeton invalide ou un jeton de session, sans appeler la suite', async () => {
    for (const token of ['nimporte-quoi', generateToken('7', 'martin', false)]) {
      const res = mockRes()
      const next = vi.fn()
      await uploadLinksRoutes.authorizeUpload({ params: { token } } as never, res as never, next)
      expect(res.statusCode).toBe(410)
      expect(next).not.toHaveBeenCalled()
    }
  })

  it("refuse si l'auteur du lien n'est plus ni propriétaire ni membre de l'album", async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, title: 'Écosse', folder: 'ecosse', user_id: 99 }] })
    query.mockResolvedValueOnce({ rows: [] }) // pas membre de l'album (partagé) non plus
    const token = signScopedToken({ voyageId: 3, userId: 7 }, 'album-upload', '30m')
    const res = mockRes()
    const next = vi.fn()
    await uploadLinksRoutes.authorizeUpload({ params: { token } } as never, res as never, next)
    expect(res.statusCode).toBe(410)
    expect(next).not.toHaveBeenCalled()
  })

  it("accepte un lien valide et traite l'envoi au nom du propriétaire, pour cet album", async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, title: 'Écosse', folder: 'ecosse', user_id: 7 }] })
    const token = signScopedToken({ voyageId: 3, userId: 7 }, 'album-upload', '30m')
    const req = { params: { token } } as { params: Record<string, string>; userId?: string; isAdmin?: boolean }
    const next = vi.fn()
    await uploadLinksRoutes.authorizeUpload(req as never, mockRes() as never, next)
    expect(next).toHaveBeenCalled()
    expect(req.userId).toBe('7')
    expect(req.isAdmin).toBe(false)
    expect(req.params.voyageId).toBe('3')
  })
})
