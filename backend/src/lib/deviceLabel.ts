// Libellé lisible d'un appareil à partir de son User-Agent (board admin : appareils abonnés aux
// notifications, ex. « iPhone · Safari », « Windows · Chrome »). Approximatif par nature.
export const deviceLabel = (userAgent: string | null | undefined): string => {
  const ua = userAgent ?? ''
  if (!ua) return 'Appareil inconnu'
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh|Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Autre système'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /SamsungBrowser/.test(ua)
      ? 'Samsung Internet'
      : /Firefox|FxiOS/.test(ua)
        ? 'Firefox'
        : /Chrome|CriOS/.test(ua)
          ? 'Chrome'
          : /Safari/.test(ua)
            ? 'Safari'
            : 'autre navigateur'
  return `${os} · ${browser}`
}
