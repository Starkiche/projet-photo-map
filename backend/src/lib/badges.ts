export type BadgeCategory = 'addresses' | 'voyages' | 'geoPhotos' | 'addressLists'
export type BadgeTier = 'bronze' | 'silver' | 'gold'

export interface BadgeCatalogEntry {
  category: BadgeCategory
  tier: BadgeTier
  label: string
  threshold: number
  count: number
  unlocked: boolean
}

export interface BadgeCounts {
  addresses: number
  voyages: number
  geoPhotos: number
  addressLists: number
}

interface CategoryDef {
  category: BadgeCategory
  thresholds: [number, number, number]
  labels: [string, string, string]
}

// Seuils bronze/argent/or par catégorie, décidés avec l'utilisateur (docs/spec/compte.md / conversation) :
// Adresses, Albums, Photos géolocalisées, Adresses ajoutées dans des listes de la communauté.
const CATEGORIES: CategoryDef[] = [
  { category: 'addresses', thresholds: [10, 50, 500], labels: ['Explorateur', 'Pro des adresses', 'Cartographe'] },
  { category: 'voyages', thresholds: [1, 10, 100], labels: ['Premier voyage', 'Globe-trotteur', 'Légende du carnet'] },
  {
    category: 'geoPhotos',
    thresholds: [20, 100, 1000],
    labels: ['Photographe géolocalisé', 'Traceur de route', 'Cartographe photo']
  },
  // Nombre d'adresses AJOUTÉES par ce profil dans des listes de la communauté (les siennes ou
  // celles de quelqu'un d'autre), pas le nombre de listes créées — demande explicite : ajouter 6
  // adresses à une seule liste déjà existante doit débloquer le palier bronze.
  { category: 'addressLists', thresholds: [5, 25, 75], labels: ['Contributeur', 'Curateur', 'Pilier de la communauté'] }
]

const TIERS: BadgeTier[] = ['bronze', 'silver', 'gold']

// Catalogue complet (4 catégories x 3 paliers = 12 entrées), chaque entrée marquée `unlocked` selon
// les compteurs du profil consulté. Sert à la fois à afficher les badges débloqués (le plus haut
// par catégorie, cf. ProfileBadges.vue) et le détail complet de chaque palier (page Badges des
// paramètres) — une seule fonction, une seule source de vérité pour les seuils/libellés, pas de
// calcul dupliqué entre les deux vues.
export function computeBadgeCatalog(counts: BadgeCounts): BadgeCatalogEntry[] {
  const entries: BadgeCatalogEntry[] = []
  for (const def of CATEGORIES) {
    const count = counts[def.category]
    def.thresholds.forEach((threshold, i) => {
      entries.push({
        category: def.category,
        tier: TIERS[i],
        label: def.labels[i],
        threshold,
        count,
        unlocked: count >= threshold
      })
    })
  }
  return entries
}
