import { DeleteObjectCommand, DeleteObjectsCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }))

process.env.R2_ACCOUNT_ID = 'test-account'
process.env.R2_ACCESS_KEY_ID = 'test-key'
process.env.R2_SECRET_ACCESS_KEY = 'test-secret'
process.env.R2_BUCKET_NAME = 'test-bucket'
process.env.R2_PUBLIC_URL = 'https://pub-test.r2.dev'

const { deleteR2Folder, deleteR2ObjectByUrl, uploadEntityPhotoToR2 } = await import('./storage.js')

describe('uploadEntityPhotoToR2', () => {
  let sendSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    sendSpy = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never)
  })

  afterEach(() => {
    sendSpy.mockRestore()
  })

  it('resizes to fit within 1400px, converts to WebP, and uploads under the given folder', async () => {
    const oversized = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: { r: 200, g: 100, b: 50 } }
    }).jpeg().toBuffer()

    const url = await uploadEntityPhotoToR2(oversized, 'adresses/42')

    expect(sendSpy).toHaveBeenCalledTimes(1)
    const command = sendSpy.mock.calls[0][0] as PutObjectCommand
    expect(command).toBeInstanceOf(PutObjectCommand)
    expect(command.input.Bucket).toBe('test-bucket')
    expect(command.input.ContentType).toBe('image/webp')
    expect(command.input.Key).toMatch(/^photos\/adresses\/42\/[0-9a-f-]+\.webp$/)

    const uploadedBuffer = command.input.Body as Buffer
    const meta = await sharp(uploadedBuffer).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.width).toBeLessThanOrEqual(1400)
    expect(meta.height).toBeLessThanOrEqual(1400)
    // Aspect ratio (3:2) preserved by `fit: 'inside'`.
    expect(meta.width! / meta.height!).toBeCloseTo(3000 / 2000, 1)

    expect(url).toBe(`https://pub-test.r2.dev/${command.input.Key}`)
  })

  it('does not upscale images smaller than the 1400px cap', async () => {
    const small = await sharp({
      create: { width: 300, height: 200, channels: 3, background: { r: 0, g: 0, b: 0 } }
    }).jpeg().toBuffer()

    await uploadEntityPhotoToR2(small, 'lieux/7')

    const command = sendSpy.mock.calls[0][0] as PutObjectCommand
    const meta = await sharp(command.input.Body as Buffer).metadata()
    expect(meta.width).toBe(300)
    expect(meta.height).toBe(200)
  })
})

describe('deleteR2ObjectByUrl', () => {
  let sendSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    sendSpy = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never)
  })

  afterEach(() => {
    sendSpy.mockRestore()
  })

  it('deletes the R2 object matching the public URL prefix', async () => {
    await deleteR2ObjectByUrl('https://pub-test.r2.dev/photos/adresses/42/abc.webp')

    expect(sendSpy).toHaveBeenCalledTimes(1)
    const command = sendSpy.mock.calls[0][0] as DeleteObjectCommand
    expect(command).toBeInstanceOf(DeleteObjectCommand)
    expect(command.input).toEqual({ Bucket: 'test-bucket', Key: 'photos/adresses/42/abc.webp' })
  })

  it('does nothing for a URL outside the R2 public bucket (never deletes arbitrary external URLs)', async () => {
    await deleteR2ObjectByUrl('https://cdn.jsdelivr.net/gh/owner/repo@main/adresses/1/old.jpg')
    await deleteR2ObjectByUrl(null)
    await deleteR2ObjectByUrl(undefined)
    await deleteR2ObjectByUrl('')

    expect(sendSpy).not.toHaveBeenCalled()
  })
})

describe('deleteR2Folder', () => {
  let sendSpy: ReturnType<typeof vi.spyOn>

  afterEach(() => {
    sendSpy.mockRestore()
  })

  it('lists objects under the folder prefix and batch-deletes them', async () => {
    sendSpy = vi.spyOn(S3Client.prototype, 'send').mockImplementation(async (command: unknown) => {
      if (command instanceof ListObjectsV2Command) {
        return { Contents: [{ Key: 'photos/adresses/42/a.webp' }, { Key: 'photos/adresses/42/b.webp' }] } as never
      }
      return {} as never
    })

    await deleteR2Folder('adresses/42')

    expect(sendSpy).toHaveBeenCalledTimes(2)
    const listCommand = sendSpy.mock.calls[0][0] as ListObjectsV2Command
    expect(listCommand.input).toEqual({ Bucket: 'test-bucket', Prefix: 'photos/adresses/42/' })

    const deleteCommand = sendSpy.mock.calls[1][0] as DeleteObjectsCommand
    expect(deleteCommand).toBeInstanceOf(DeleteObjectsCommand)
    expect(deleteCommand.input).toEqual({
      Bucket: 'test-bucket',
      Delete: { Objects: [{ Key: 'photos/adresses/42/a.webp' }, { Key: 'photos/adresses/42/b.webp' }] }
    })
  })

  it('skips the batch-delete call when the folder is already empty', async () => {
    sendSpy = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({ Contents: [] } as never)

    await deleteR2Folder('lieux/999')

    expect(sendSpy).toHaveBeenCalledTimes(1)
    expect(sendSpy.mock.calls[0][0]).toBeInstanceOf(ListObjectsV2Command)
  })
})
