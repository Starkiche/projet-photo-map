import L from 'leaflet'

// Fond des cartes du Défi (jeu et résultats) : OpenStreetMap, en couleurs, à tous les zooms.
export const addChallengeBaseLayers = (map: L.Map) => {
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 18
  }).addTo(map)
}
