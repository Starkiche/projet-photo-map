import L from 'leaflet'

// Vignette photo (et "pile" de photos) sur une carte Leaflet : même HTML que les vignettes du globe
// de profil (PhotoGlobeCesium.vue), styles partagés dans assets/styles/scss/components/photoPile.scss.
// Utilisé par la carte de la communauté (CommunityPhotoMap.vue) et la carte d'un album (PhotoMap.vue).

const escapeAttr = (value: string) => value.replace(/["&<>]/g, (c) => ({ '"': '&quot;', '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

// Icône de taille nulle : la vignette est positionnée en CSS pour que sa pointe tombe sur les
// coordonnées. `count` > 1 : pile (carte décalée derrière + compteur).
export const buildPhotoMarkerIcon = (imageUrl: string | undefined, count = 1) =>
  L.divIcon({
    html: `
      <div class="photo-marker${count > 1 ? ' photo-marker--group' : ''}">
        <span class="photo-marker__frame">
          ${imageUrl ? `<img src="${escapeAttr(imageUrl)}" alt="" decoding="async" draggable="false" />` : ''}
        </span>
        ${count > 1 ? `<span class="photo-marker__count">${count > 999 ? '999+' : count}</span>` : ''}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'photo-marker-wrapper'
  })
