import type { IFinanceAlias } from '../interfaces/IFinance'

// Comparaison insensible à la casse, aux accents et aux espaces multiples : « Déyan » trouve « DEYAN ».
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()

export const labelMatches = (label: string, pattern: string) => {
  const needle = normalize(pattern)
  return needle.length > 0 && normalize(label).includes(needle)
}

// Vrai nom du commerce pour un libellé : la correspondance dont le motif est contenu dans le
// libellé ; si plusieurs conviennent, la plus précise (motif le plus long) l'emporte.
export const findAlias = (label: string, aliases: IFinanceAlias[]): IFinanceAlias | null => {
  let best: IFinanceAlias | null = null
  for (const alias of aliases) {
    if (labelMatches(label, alias.pattern) && (!best || alias.pattern.length > best.pattern.length)) best = alias
  }
  return best
}
