// Page où revenir après connexion / inscription, quand on y est arrivé sans compte (ex. lien
// partagé vers un album public, VisitorBanner.vue). L'inscription passe par un email de
// confirmation (ConfirmEmailPage.vue) : la page est donc retenue dans le navigateur, avec une
// durée de vie limitée pour ne pas rediriger quelqu'un qui reviendrait des jours plus tard.
const STORAGE_KEY = 'photomap-return-to'
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export const setReturnTo = (path: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // Stockage indisponible (navigation privée…) : on retombera sur le profil, comme avant.
  }
}

export const consumeReturnTo = (): string | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    localStorage.removeItem(STORAGE_KEY)
    if (!raw) return null
    const { path, at } = JSON.parse(raw) as { path?: unknown; at?: unknown }
    // Chemin interne uniquement (jamais d'URL externe), et pas trop ancien.
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null
    if (typeof at !== 'number' || Date.now() - at > MAX_AGE_MS) return null
    return path
  } catch {
    return null
  }
}
