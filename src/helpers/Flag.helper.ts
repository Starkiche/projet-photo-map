// URL d'un petit drapeau PNG pour un code pays ISO 3166-1 alpha-2 (ex: "FR"), via flagcdn.com.
// Préféré à l'emoji drapeau (combinaison de "regional indicator symbols" Unicode) : Windows ne
// fournit pas les glyphes couleur correspondants par défaut et affiche le code à deux lettres en
// texte brut à la place — une image garantit le même rendu partout.
export const getFlagUrl = (isoCode: string): string => {
  return `https://flagcdn.com/24x18/${isoCode.toLowerCase()}.png`
}

// Nom de pays comparable quelle que soit sa saisie : sans accents, en minuscules, tirets et espaces
// unifiés (« États-Unis », « Etats-Unis », « etats unis » → « etats unis » ; « Thailande » →
// « thailande », comme « Thaïlande »).
export const normalizeCountryName = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim()

// Nations du Royaume-Uni (absentes de la liste des pays, qui ne connaît que le Royaume-Uni) :
// drapeaux régionaux de flagcdn.
export const UK_NATION_CODES: Record<string, string> = {
  ecosse: 'gb-sct',
  angleterre: 'gb-eng',
  'pays de galles': 'gb-wls',
  'irlande du nord': 'gb-nir'
}

// Code drapeau d'un nom de pays, d'après la liste des pays (getAllPays) : correspondance tolérante
// (accents, majuscules, tirets) + nations du Royaume-Uni.
export const buildCountryCodeLookup = (pays: { nom: string; code: string }[]) => {
  const codes = new Map<string, string>(Object.entries(UK_NATION_CODES))
  for (const p of pays) codes.set(normalizeCountryName(p.nom), p.code)
  return (countryName?: string): string | undefined => (countryName ? codes.get(normalizeCountryName(countryName)) : undefined)
}
