// URL d'un petit drapeau PNG pour un code pays ISO 3166-1 alpha-2 (ex: "FR"), via flagcdn.com.
// Préféré à l'emoji drapeau (combinaison de "regional indicator symbols" Unicode) : Windows ne
// fournit pas les glyphes couleur correspondants par défaut et affiche le code à deux lettres en
// texte brut à la place — une image garantit le même rendu partout.
export const getFlagUrl = (isoCode: string): string => {
  return `https://flagcdn.com/24x18/${isoCode.toLowerCase()}.png`
}
