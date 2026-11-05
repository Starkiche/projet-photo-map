// « 1 vue », « 12 vues », « 1 234 téléchargements » (pluriel en s, séparateur de milliers français).
export const formatCount = (count: number, singular: string): string =>
  `${count.toLocaleString('fr-FR')} ${count > 1 ? `${singular}s` : singular}`
