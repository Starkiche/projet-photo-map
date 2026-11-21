import { describe, expect, it } from 'vitest'
import { pushCategoryOf, pushText, resolvePushPrefs } from './pushText.js'

const source = (type: string, extra: Partial<Parameters<typeof pushText>[0]> = {}) => ({
  type,
  targetType: null,
  targetTitle: null,
  actorName: 'Léa',
  meta: null,
  ...extra
})

describe('pushText', () => {
  it('reprend le texte de la cloche', () => {
    expect(pushText(source('follow'))).toBe('Léa vous suit désormais.')
    expect(pushText(source('like', { targetType: 'photo' }))).toBe('Léa a aimé votre photo.')
    expect(pushText(source('comment', { targetType: 'voyage', targetTitle: 'Japon' }))).toBe('Léa a commenté votre album « Japon ».')
    expect(pushText(source('album_invite_accepted', { targetTitle: 'Ski' }))).toBe('Léa a rejoint votre album « Ski ».')
    expect(pushText(source('admin_message', { actorName: null, meta: { message: 'Salut Lucas' } }))).toBe('Salut Lucas')
    expect(pushText(source('award_unlocked', { actorName: null, meta: { kind: 'badge', label: 'Globe-trotter', tier: 'silver' } }))).toBe(
      'Nouveau badge débloqué : « Globe-trotter » (argent) 🎉'
    )
  })

  it('a un texte pour un type inconnu et un auteur absent', () => {
    expect(pushText(source('nouveau_type'))).toBe('Vous avez une nouvelle notification.')
    expect(pushText(source('follow', { actorName: null }))).toBe("Quelqu'un vous suit désormais.")
  })
})

describe('pushCategoryOf', () => {
  it.each([
    ['follow_request', 'follows'],
    ['like', 'likes'],
    ['comment', 'comments'],
    ['album_invite', 'shared'],
    ['trip_member_left', 'shared'],
    ['shared_album_deleted', 'shared'],
    ['award_unlocked', 'challenge'],
    ['photo_report', 'admin'],
    ['premium_ended', 'account']
  ])('%s → %s', (type, category) => {
    expect(pushCategoryOf(type)).toBe(category)
  })
})

describe('resolvePushPrefs', () => {
  it('active tout par défaut et garde les choix enregistrés', () => {
    expect(Object.values(resolvePushPrefs(null)).every(Boolean)).toBe(true)
    const prefs = resolvePushPrefs({ likes: false })
    expect(prefs.likes).toBe(false)
    expect(prefs.comments).toBe(true)
  })
})
