// Designs de la carte d'un album, choisis album par album par son créateur (ModalSpineCustomizer.vue).
// Livres : rendus en CSS / SVG dans VoyageCard.vue (classe `book--<key>`) ; autres styles :
// AlbumStyledCard.vue.
// Même liste côté serveur (ALBUM_CARD_STYLES, routes/voyages.ts).
export type BookCardStyle = 'classic' | 'leather' | 'elastic' | 'antique' | 'spiral' | 'cloth' | 'kraft'
export type OtherCardStyle = 'polaroid' | 'postcard' | 'travelbook' | 'magazine'
export type AlbumCardStyle = BookCardStyle | OtherCardStyle

export interface IAlbumCardStyle {
  key: AlbumCardStyle
  // Livre (VoyageCard.vue, classe book--<key>) ou autre style (AlbumStyledCard.vue).
  family: 'book' | 'other'
  label: string
  description: string
  // Le motif de tranche (rayures, points…) ne s'applique qu'à certains designs ; la couleur à tous.
  usesPattern: boolean
}

export const ALBUM_CARD_STYLES: IAlbumCardStyle[] = [
  { key: 'classic', family: 'book', label: 'Classique', description: 'Tranche colorée à motif', usesPattern: true },
  { key: 'leather', family: 'book', label: 'Cuir cousu', description: 'Cuir teinté, coutures apparentes', usesPattern: false },
  { key: 'elastic', family: 'book', label: 'Carnet à élastique', description: 'Couverture souple, élastique et signet', usesPattern: false },
  { key: 'antique', family: 'book', label: 'Livre ancien', description: 'Nervures, coins en laiton, tranche dorée', usesPattern: false },
  { key: 'spiral', family: 'book', label: 'Carnet à spirale', description: 'Spirale métallique, pages blanches', usesPattern: false },
  { key: 'cloth', family: 'book', label: 'Toile reliée', description: 'Toile tissée, sobre et élégante', usesPattern: false },
  { key: 'kraft', family: 'book', label: 'Kraft & ficelle', description: 'Papier kraft, ficelle et tampon', usesPattern: false },
  { key: 'polaroid', family: 'other', label: 'Polaroïd', description: 'Cadre blanc, scotch, légende manuscrite — se redresse au survol', usesPattern: false },
  { key: 'postcard', family: 'other', label: 'Carte postale', description: 'Timbre et cachet de la poste — se retourne pour lire le petit mot', usesPattern: false },
  { key: 'travelbook', family: 'other', label: 'Carnet de voyage', description: "Cuir, titre doré, tampons des pays — s'entrouvre au survol", usesPattern: false },
  { key: 'magazine', family: 'other', label: 'Magazine', description: 'Couverture de magazine, grand titre — la photo zoome au survol', usesPattern: false }
]

export const resolveAlbumCardStyle = (value?: string): AlbumCardStyle =>
  ALBUM_CARD_STYLES.some((s) => s.key === value) ? (value as AlbumCardStyle) : 'classic'

export const isBookCardStyle = (style: AlbumCardStyle): style is BookCardStyle =>
  ALBUM_CARD_STYLES.find((s) => s.key === style)?.family === 'book'
