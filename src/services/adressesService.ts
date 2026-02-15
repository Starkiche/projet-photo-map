import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'

interface CreateAddressInput {
  title: string
  locationName: string
  latitude: number
  longitude: number
  description: string
  typeOfAdress: string[]
  noteConsomables?: number
  noteLieu?: number
  webSiteLink?: string
  googleMapsLink?: string
}

export async function loadAdresses(): Promise<IAdresse[]> {
  const res = await fetch('/adresses/dataAdresses.json')
  return res.json()
}

/**
 * Génère le JSON pour ajouter une adresse via le script CLI
 * Utilisez: node scripts/addAddress.mjs '<JSON>'
 */
export function getAddressJSON(input: CreateAddressInput): string {
  return JSON.stringify(input)
}
