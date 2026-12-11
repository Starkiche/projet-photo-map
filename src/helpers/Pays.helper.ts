import type { IPays } from '@/interfaces/IPays'

// La plupart des albums sont en France : elle passe en tête des listes de pays (le reste garde
// l'ordre du serveur, alphabétique).
export const withFranceFirst = (pays: IPays[]): IPays[] => {
  const index = pays.findIndex((p) => p.nom === 'France')
  return index > 0 ? [pays[index]!, ...pays.slice(0, index), ...pays.slice(index + 1)] : pays
}
