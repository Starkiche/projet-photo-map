// Plusieurs composants d'une même page demandent la même donnée au même moment (ex. le profil, lu par
// la sidebar et par la page) : une seule requête part, son résultat est partagé. Rien n'est gardé une
// fois la réponse reçue : la demande suivante repart au serveur.
const pending = new Map<string, Promise<unknown>>()

export const shareRequest = async <T extends object>(key: string, request: () => Promise<T>): Promise<T> => {
  // Compte compris dans la clé : pas de réponse partagée entre deux sessions.
  const fullKey = `${localStorage.getItem('authToken') ?? ''}|${key}`
  let current = pending.get(fullKey) as Promise<T> | undefined
  if (!current) {
    current = request().finally(() => pending.delete(fullKey))
    pending.set(fullKey, current)
  }
  // Copie pour chacun : certains modifient l'objet reçu (ex. le nombre d'abonnés sur le profil).
  return { ...(await current) }
}
