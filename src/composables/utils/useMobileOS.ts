export type MobileOS = 'android' | 'ios' | null

// Détection best-effort par user-agent, seul moyen disponible depuis le web pour distinguer
// Android/iOS : sert uniquement à adapter un texte d'aide (quel sélecteur choisir pour garder la
// géoloc EXIF, cf. AddAlbumPage.vue / ModalAddPhotos.vue), jamais une décision fonctionnelle
// bloquante — une détection ratée dégrade au pire vers "pas de conseil affiché".
export function detectMobileOS(): MobileOS {
  const ua = navigator.userAgent

  if (/Android/i.test(ua)) return 'android'
  // iPadOS se présente comme un Mac depuis iOS 13 (desktop-class UA) — seul le multi-touch le
  // distingue d'un vrai Mac, qui n'a pas de `maxTouchPoints` significatif.
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'

  return null
}

export function useMobileOS(): MobileOS {
  return detectMobileOS()
}
