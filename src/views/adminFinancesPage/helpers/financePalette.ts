// Palette catégorielle des sections (8 teintes, ordre fixe, validée daltonisme clair/sombre).
// Une section garde la couleur de son rang de création (colorIndex) : supprimer ou filtrer une
// autre section ne repeint jamais les survivantes. Au-delà de 8 sections : gris neutre, et le
// donut les regroupe dans "Autres" plutôt que d'inventer une 9e teinte.
const LIGHT = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948']
const DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']

export const FINANCE_PALETTE_SIZE = LIGHT.length
export const UNCLASSIFIED_COLOR = { light: '#b4b2a9', dark: '#5f5e58' }
export const OTHER_COLOR = { light: '#8a8880', dark: '#8a8880' }

export const sectionColor = (colorIndex: number, isDark: boolean): string => {
  const palette = isDark ? DARK : LIGHT
  return colorIndex < palette.length ? palette[colorIndex]! : isDark ? OTHER_COLOR.dark : OTHER_COLOR.light
}

const currencyFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export const formatEuro = (value: number): string => currencyFormatter.format(value)
