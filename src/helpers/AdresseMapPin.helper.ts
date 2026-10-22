import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiStar } from '@mdi/js'
import L from 'leaflet'

// Pastilles d'adresses "à la Airbnb" partagées par AdressesPage.vue et AddressesMap.vue (styles
// globaux dans assets/styles/scss/components/adresseMapPins.scss).

const MARKER_TITLE_MAX_LENGTH = 10

// Le titre vient de l'utilisateur (et potentiellement d'un autre compte) : échappé avant d'être
// injecté dans le HTML du divIcon.
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)

const truncateTitle = (title: string) =>
  title.length > MARKER_TITLE_MAX_LENGTH ? `${title.slice(0, MARKER_TITLE_MAX_LENGTH)}...` : title

// Icône du type + début du titre (+ étoile si top adresse). `isActive` : pastille inversée.
// `number` : numéro de l'adresse dans une liste (détail d'une liste d'adresses), repris sur sa carte.
export const buildAdresseIcon = (adresse: IAdresse, isActive: boolean, number?: number) => {
  const typeConfig = getAdresseTypeConfig(adresse.typeOfAdress?.[0])
  const title = adresse.title ?? ''
  return L.divIcon({
    html: `
      <div class="adr-pin${isActive ? ' adr-pin--active' : ''}" style="--pin-color: ${typeConfig.hexColor}" title="${escapeHtml(title)}">
        <span class="adr-pin__icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${typeConfig.icon}"></path></svg>
        </span>
        ${number ? `<span class="adr-pin__num">${number}</span>` : ''}
        <span class="adr-pin__label">${escapeHtml(truncateTitle(title))}</span>
        ${adresse.isTopAddress ? `<span class="adr-pin__top"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${mdiStar}"></path></svg></span>` : ''}
      </div>
    `,
    // Taille nulle + ancre à l'origine : la pastille est positionnée en CSS (translate -50%/-100%)
    // pour que sa pointe tombe pile sur les coordonnées, quelle que soit la longueur du titre.
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'adr-pin-wrapper'
  })
}

export const buildAdresseClusterIcon = (cluster: L.MarkerCluster) => {
  const count = cluster.getChildCount()
  const size = count < 10 ? 36 : count < 50 ? 42 : 50
  return L.divIcon({
    html: `<div class="adr-cluster" style="width:${size}px;height:${size}px">${count}</div>`,
    iconSize: [size, size],
    className: 'adr-cluster-wrapper'
  })
}
