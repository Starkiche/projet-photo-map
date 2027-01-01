import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PhotoUploadOutcome } from './albumPhotoUpload'

const slotsMock = vi.fn()
const putMock = vi.fn()
const registerMock = vi.fn()
const legacyMock = vi.fn()
vi.mock('@/services/voyageService', () => ({
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      public status: number
    ) {
      super(message)
    }
  },
  requestDirectUploadSlots: (...args: unknown[]) => slotsMock(...args),
  putToSignedUrl: (...args: unknown[]) => putMock(...args),
  registerDirectUpload: (...args: unknown[]) => registerMock(...args),
  addPhotosToVoyageEndpoint: (...args: unknown[]) => legacyMock(...args)
}))
vi.mock('@/helpers/imageResize.helper', () => ({
  resizeForDisplay: () => Promise.resolve({ blob: new Blob(['x']), type: 'image/webp', width: 10, height: 10 })
}))
vi.mock('@/stores/faceScanStore', () => ({ useFaceScanStore: () => ({ scanNewSoon: vi.fn() }) }))

const networkError = () => new TypeError('Failed to fetch')
const photos = (count: number) => Array.from({ length: count }, (_, i) => new File(['x'], `${i}.jpg`, { type: 'image/jpeg' }))
const setOnline = (online: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)

// Module rechargé à chaque test : l'indisponibilité de l'envoi direct est gardée pour la session.
const load = async () => {
  vi.resetModules()
  const { uploadPhotosToAlbum } = await import('./albumPhotoUpload')
  const { ApiError } = await import('@/services/voyageService')
  const run = (files: File[], extra: { signal?: AbortSignal; onWaiting?: (w: boolean) => void } = {}) => {
    const outcomes: PhotoUploadOutcome[] = []
    const done = uploadPhotosToAlbum(1, files, 1400, { onResult: (o) => outcomes.push(o), ...extra })
    return { outcomes, done }
  }
  return { run, ApiError }
}

describe('uploadPhotosToAlbum', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    setOnline(true)
    slotsMock.mockReset().mockImplementation((_id: number, files: { name: string }[]) =>
      Promise.resolve(
        files.map((f) => ({
          displayKey: `d-${f.name}`,
          displayUploadUrl: `display/${f.name}`,
          sourceKey: `s-${f.name}`,
          sourceContentType: 'image/jpeg',
          sourceUploadUrl: `source/${f.name}`
        }))
      )
    )
    putMock.mockReset().mockResolvedValue(undefined)
    registerMock.mockReset().mockResolvedValue({})
    legacyMock.mockReset().mockResolvedValue({})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('retente un fichier après une coupure passagère, sans passer par le serveur', async () => {
    const { run } = await load()
    putMock.mockRejectedValueOnce(networkError())
    const { outcomes, done } = run(photos(2))
    await vi.runAllTimersAsync()
    await done
    expect(outcomes.map((o) => o.ok)).toEqual([true, true])
    expect(putMock).toHaveBeenCalledTimes(5)
    expect(legacyMock).not.toHaveBeenCalled()
  })

  it('ne retente pas un vrai refus (quota)', async () => {
    const { run, ApiError } = await load()
    slotsMock.mockRejectedValue(new ApiError('Quota atteint', 400))
    const { outcomes, done } = run(photos(1))
    await vi.runAllTimersAsync()
    await done
    expect(slotsMock).toHaveBeenCalledTimes(1)
    expect(outcomes[0]).toMatchObject({ ok: false, reason: 'Quota atteint' })
  })

  it("signale la photo dont l'original ne passe pas, au lieu de la garder sans lui", async () => {
    const { run } = await load()
    putMock.mockImplementation((url: string) => (url === 'source/0.jpg' ? Promise.reject(networkError()) : Promise.resolve()))
    const { outcomes, done } = run(photos(2))
    await vi.runAllTimersAsync()
    await done
    expect(registerMock.mock.calls[0]![1]).toHaveLength(1)
    expect(outcomes.find((o) => o.file.name === '0.jpg')).toMatchObject({ ok: false, reason: 'connexion perdue' })
    expect(outcomes.find((o) => o.file.name === '1.jpg')?.ok).toBe(true)
  })

  it('hors ligne : attend le réseau puis reprend, même après une longue coupure', async () => {
    const { run } = await load()
    const onWaiting = vi.fn()
    setOnline(false)
    slotsMock.mockRejectedValueOnce(networkError())
    const { outcomes, done } = run(photos(1), { onWaiting })
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
    expect(onWaiting).toHaveBeenLastCalledWith(true)
    expect(outcomes).toEqual([])
    setOnline(true)
    window.dispatchEvent(new Event('online'))
    await vi.runAllTimersAsync()
    await done
    expect(onWaiting).toHaveBeenLastCalledWith(false)
    expect(outcomes[0]?.ok).toBe(true)
  })

  it("s'arrête tout de suite pendant l'attente du réseau, sans compter d'échec", async () => {
    const { run } = await load()
    const controller = new AbortController()
    setOnline(false)
    slotsMock.mockRejectedValue(networkError())
    const { outcomes, done } = run(photos(8), { signal: controller.signal })
    await vi.advanceTimersByTimeAsync(1000)
    controller.abort()
    await vi.runAllTimersAsync()
    await done
    expect(outcomes).toEqual([])
    expect(legacyMock).not.toHaveBeenCalled()
  })

  it('compte comme ajoutée une photo déjà enregistrée (réponse perdue)', async () => {
    const { run } = await load()
    registerMock
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ skipped: [{ name: '0.jpg', reason: 'déjà enregistrée', displayKey: 'd-0.jpg', alreadyRegistered: true }] })
    const { outcomes, done } = run(photos(1))
    await vi.runAllTimersAsync()
    await done
    expect(outcomes).toEqual([expect.objectContaining({ ok: true })])
  })

  it('redemande des liens quand ils ont expiré pendant la coupure', async () => {
    const { run, ApiError } = await load()
    setOnline(false)
    putMock.mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError())
    const { outcomes, done } = run(photos(1))
    await vi.advanceTimersByTimeAsync(40 * 60 * 1000)
    putMock.mockRejectedValueOnce(new ApiError('403', 403)).mockRejectedValueOnce(new ApiError('403', 403))
    setOnline(true)
    window.dispatchEvent(new Event('online'))
    await vi.runAllTimersAsync()
    await done
    expect(slotsMock).toHaveBeenCalledTimes(2)
    expect(outcomes).toEqual([expect.objectContaining({ ok: true })])
  })

  it("abandonne l'envoi direct après 3 lots refusés par le stockage, pas avant", async () => {
    const { run, ApiError } = await load()
    putMock.mockRejectedValue(new ApiError('403', 403))
    const { outcomes, done } = run(photos(30))
    await vi.runAllTimersAsync()
    await done
    expect(slotsMock).toHaveBeenCalledTimes(3)
    expect(outcomes.filter((o) => o.ok)).toHaveLength(30)
  })

  it("n'insiste pas sur tout l'album quand trois lots de suite sont perdus", async () => {
    const { run } = await load()
    slotsMock.mockRejectedValue(networkError())
    const { outcomes, done } = run(photos(60))
    await vi.runAllTimersAsync()
    await done
    expect(slotsMock).toHaveBeenCalledTimes(12)
    expect(outcomes).toHaveLength(60)
    expect(outcomes.every((o) => !o.ok)).toBe(true)
  })
})
