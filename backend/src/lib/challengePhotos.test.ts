import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
vi.mock('../db.js', () => ({ default: { query: (...args: unknown[]) => queryMock(...args) } }))
const deleteR2ObjectMock = vi.fn().mockResolvedValue(undefined)
const copyR2ObjectMock = vi.fn().mockResolvedValue(undefined)
vi.mock('./storage.js', () => ({
  deleteR2Object: (...args: unknown[]) => deleteR2ObjectMock(...args),
  copyR2Object: (...args: unknown[]) => copyR2ObjectMock(...args)
}))

process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { parisDate, retireChallengePhotos, snapshotChallengePhoto } = await import('./challengePhotos.js')

const today = parisDate()
const past = '2000-01-01'

describe('retireChallengePhotos', () => {
  beforeEach(() => {
    queryMock.mockReset()
    deleteR2ObjectMock.mockClear()
  })

  it("keeps today's copy until midnight but purges past days right away", async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        { challenge_date: today, round: 2, snapshot_key: 'photos/challenges/today/2.webp' },
        { challenge_date: past, round: 4, snapshot_key: 'photos/challenges/past/4.webp' }
      ]
    })
    queryMock.mockResolvedValue({ rows: [] })

    await retireChallengePhotos({ photoIds: [10, 11] })

    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('SET retire_pending = TRUE'), [today, 2])
    expect(deleteR2ObjectMock).toHaveBeenCalledTimes(1)
    expect(deleteR2ObjectMock).toHaveBeenCalledWith('photos/challenges/past/4.webp')
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('SET removed = TRUE'), [past, 4])
  })

  it("account deletion (immediate) purges today's copy too", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ challenge_date: today, round: 1, snapshot_key: 'k1' }] })
    queryMock.mockResolvedValue({ rows: [] })

    await retireChallengePhotos({ ownerId: 7 }, { immediate: true })

    expect(queryMock.mock.calls[0]![1]).toEqual([7])
    expect(deleteR2ObjectMock).toHaveBeenCalledWith('k1')
    expect(queryMock).not.toHaveBeenCalledWith(expect.stringContaining('SET retire_pending = TRUE'), expect.anything())
  })

  it('without its own copy, today’s photo is removed immediately (the original file is going away)', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ challenge_date: today, round: 3, snapshot_key: null }] })
    queryMock.mockResolvedValue({ rows: [] })

    await retireChallengePhotos({ photoIds: [12] })

    expect(deleteR2ObjectMock).not.toHaveBeenCalled()
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining('SET removed = TRUE'), [today, 3])
  })

  it('never throws (the author action must go through)', async () => {
    queryMock.mockRejectedValueOnce(new Error('db down'))
    await expect(retireChallengePhotos({ photoIds: [1] })).resolves.toBeUndefined()
  })
})

describe('snapshotChallengePhoto', () => {
  it('copies the photo into the challenge folder', async () => {
    const snapshot = await snapshotChallengePhoto('photos/voyages/japon/a.webp', '2026-10-18', 3)
    expect(copyR2ObjectMock).toHaveBeenCalledWith('photos/voyages/japon/a.webp', snapshot!.key)
    expect(snapshot!.key).toMatch(/^photos\/challenges\/2026-10-18\/3-.+\.webp$/)
    expect(snapshot!.url).toBe(`https://pub-test.r2.dev/${snapshot!.key}`)
  })

  it('returns null for a legacy photo without its own file', async () => {
    expect(await snapshotChallengePhoto(null, '2026-10-18', 1)).toBeNull()
  })
})
