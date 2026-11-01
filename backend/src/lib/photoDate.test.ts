import { describe, expect, it } from 'vitest'
import { dateFromFilename, dateFromTimestamp, parseLastModified, resolvePhotoDate } from './photoDate.js'

const NOW = Date.UTC(2026, 10, 1, 12, 0, 0) // 1er novembre 2026

describe('dateFromFilename', () => {
  it.each([
    // WhatsApp
    ['IMG-20230415-WA0012.jpg', { date: '2023-04-15' }],
    ['VID-20230415-WA0003.mp4', { date: '2023-04-15' }],
    ['WhatsApp Image 2023-04-15 at 14.32.10.jpeg', { date: '2023-04-15', time: '14:32:10' }],
    ['WhatsApp Image 2023-04-15 at 14.32.10 (1).jpeg', { date: '2023-04-15', time: '14:32:10' }],
    ['WhatsApp Image 2023-04-15 à 09.05.01.jpeg', { date: '2023-04-15', time: '09:05:01' }],
    // Facebook / Messenger téléchargé (horodatage, heure de Paris : UTC+2 en été)
    ['FB_IMG_1681569130000.jpg', { date: '2023-04-15', time: '16:32:10' }],
    // Android
    ['20230415_143210.jpg', { date: '2023-04-15', time: '14:32:10' }],
    ['IMG_20230415_143210.jpg', { date: '2023-04-15', time: '14:32:10' }],
    ['PXL_20230415_143210123.jpg', { date: '2023-04-15', time: '14:32:10' }],
    ['PXL_20230415_143210123.MP.jpg', { date: '2023-04-15', time: '14:32:10' }],
    ['VID_20230415_143210.mp4', { date: '2023-04-15', time: '14:32:10' }],
    ['IMG20230415143210.jpg', { date: '2023-04-15', time: '14:32:10' }],
    // Captures d'écran
    ['Screenshot_20230415-143210.png', { date: '2023-04-15', time: '14:32:10' }],
    ['Screenshot_2023-04-15-14-32-10-123_com.whatsapp.jpg', { date: '2023-04-15', time: '14:32:10' }],
    ["Capture d’écran 2023-04-15 à 14.32.10.png", { date: '2023-04-15', time: '14:32:10' }],
    ['Screenshot 2023-04-15 at 14.32.10.png', { date: '2023-04-15', time: '14:32:10' }],
    // Date seule
    ['vacances 2023-04-15.jpg', { date: '2023-04-15' }],
    ['photo_20230415.jpg', { date: '2023-04-15' }]
  ])('%s', (name, expected) => {
    expect(dateFromFilename(name, NOW)).toEqual(expected)
  })

  it.each([
    'received_1234567890123456.jpeg', // Messenger : identifiant
    'received_2016041512304512.jpeg',
    'IMG_1234.JPG', // iPhone : numéro
    'DSC01234.JPG',
    '20231345_143210.jpg', // mois 13
    '20230230_120000.jpg', // 30 février
    '20300101_120000.jpg', // dans le futur
    '18990101_120000.jpg', // trop ancien
    'photo-123456789012345678.jpg' // nombre trop long
  ])('no date in %s', (name) => {
    expect(dateFromFilename(name, NOW)).toBeNull()
  })

  it('keeps the day when the time is not plausible', () => {
    expect(dateFromFilename('20230415_256010.jpg', NOW)).toEqual({ date: '2023-04-15' })
  })
})

describe('dateFromTimestamp', () => {
  it('uses Paris time (the day can differ from UTC)', () => {
    expect(dateFromTimestamp(Date.UTC(2023, 0, 14, 23, 30, 0), NOW)).toEqual({ date: '2023-01-15', time: '00:30:00' })
  })

  it('rejects absurd values', () => {
    expect(dateFromTimestamp(0, NOW)).toBeNull()
    expect(dateFromTimestamp(Date.UTC(2031, 0, 1), NOW)).toBeNull()
  })
})

describe('resolvePhotoDate', () => {
  const lastModified = Date.UTC(2023, 5, 2, 10, 0, 0) // 2 juin 2023, 12:00 à Paris

  it('prefers the date read in the file', () => {
    expect(resolvePhotoDate({ date: '2022-08-01', time: '18:00:00' }, 'IMG-20230415-WA0012.jpg', lastModified, NOW)).toEqual({
      date: '2022-08-01',
      takenTime: '18:00:00'
    })
  })

  it('then the file name', () => {
    expect(resolvePhotoDate({ date: '' }, 'IMG-20230415-WA0012.jpg', lastModified, NOW)).toEqual({ date: '2023-04-15' })
  })

  it('then the date of the file on the device (Messenger photo)', () => {
    expect(resolvePhotoDate({ date: '' }, 'received_1234567890123456.jpeg', lastModified, NOW)).toEqual({
      date: '2023-06-02',
      takenTime: '12:00:00'
    })
  })

  it('finally the upload day', () => {
    expect(resolvePhotoDate({}, 'received_1234567890123456.jpeg', null, NOW)).toEqual({ date: '2026-11-01' })
  })

  it('parses lastModified from the browser', () => {
    expect(parseLastModified('1681569130000')).toBe(1681569130000)
    expect(parseLastModified(1681569130000)).toBe(1681569130000)
    expect(parseLastModified('')).toBeNull()
    expect(parseLastModified('abc')).toBeNull()
    expect(parseLastModified(undefined)).toBeNull()
  })
})
