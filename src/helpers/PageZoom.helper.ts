// Remet le zoom du navigateur (pincement sur la page entière) à 100 %.
//
// Il n'existe pas d'API pour annuler le zoom du navigateur. Astuce reconnue (Chrome Android,
// Safari iOS) : interdire un instant le zoom via la balise viewport (`maximum-scale=1`) force le
// navigateur à revenir à l'échelle 1, puis on rétablit la balise d'origine pour laisser
// l'utilisateur zoomer à nouveau ailleurs dans l'appli (accessibilité).
const RESTORE_DELAY_MS = 300

export const resetPageZoom = () => {
  const scale = window.visualViewport?.scale ?? 1
  if (scale <= 1.01) return
  const metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]'))
  if (!metas.length) return
  const originals = metas.map((meta) => meta.content)
  metas.forEach((meta) => (meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0'))
  setTimeout(() => metas.forEach((meta, i) => (meta.content = originals[i] ?? meta.content)), RESTORE_DELAY_MS)
}
