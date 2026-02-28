import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Chemin depuis backend/src/routes vers backend/data/adresses/
const backendRoot = path.resolve(__dirname, '../../')
const dataPath = path.join(backendRoot, 'data/adresses/dataAdresses.json')

interface Address {
  id: number
  typeOfAdress: string[]
  title: string
  pointsForts: string[]
  locationName: string
  country: string
  city?: string
  latitude: number
  longitude: number
  mainPicSrc: string
  additionalPicsSrc: string[]
  description: string
  googleMapsLink: string
  webSiteLink?: string
  noteConsomables?: number
  noteLieu?: number
}

let addresses: Address[] = []
let addressesCache: Address[] = []
let lastCacheTime = 0
const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

// Charger les données au démarrage (fallback local)
const loadAddressesLocal = (): void => {
  try {
    const data = fs.readFileSync(dataPath, 'utf-8')
    addresses = JSON.parse(data)
  } catch (err) {
    console.error('Error loading addresses from local:', err)
    addresses = []
  }
}

loadAddressesLocal()

// Initialiser le cache avec les données locales au démarrage
addressesCache = [...addresses]
lastCacheTime = Date.now()

console.log(`[Addresses] Initialized with ${addressesCache.length} local addresses`)

export const addressesRoutes = {
  getAll: async (req: Request, res: Response): Promise<void> => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1)
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20)

    const now = Date.now()

    // Charger depuis le local ou cache
    let data = addressesCache
    if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
      loadAddressesLocal()
      data = addresses
      addressesCache = data
      lastCacheTime = now
    }

    const total = data.length
    const totalPages = Math.ceil(total / limit)
    const start = (page - 1) * limit
    const end = start + limit

    const paginatedAddresses = data.slice(start, end)

    res.json({
      data: paginatedAddresses,
      pagination: {
        page,
        limit,
        total,
        totalPages
      }
    })
  },

  getById: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params

    const now = Date.now()
    let data = addressesCache

    if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
      loadAddressesLocal()
      data = addresses
      addressesCache = data
      lastCacheTime = now
    }

    const address = data.find((a) => a.id === parseInt(id))

    if (!address) {
      res.status(404).json({ error: 'Address not found' })
      return
    }

    res.json(address)
  },

  create: async (req: Request, res: Response): Promise<void> => {
    const {
      title,
      locationName,
      country,
      city,
      latitude,
      longitude,
      description,
      typeOfAdress,
      pointsForts,
      noteConsomables,
      noteLieu,
      webSiteLink,
      googleMapsLink
    } = req.body

    // Charger les données actuelles
    const now = Date.now()
    let data = addressesCache

    if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
      loadAddressesLocal()
      data = addresses
      addressesCache = data
      lastCacheTime = now
    }

    const newAddress: Address = {
      id: Math.max(...data.map((a) => a.id), 0) + 1,
      title,
      locationName,
      country,
      city,
      latitude: typeof latitude === 'string' ? parseFloat(latitude) : latitude,
      longitude: typeof longitude === 'string' ? parseFloat(longitude) : longitude,
      description,
      typeOfAdress: typeof typeOfAdress === 'string' ? JSON.parse(typeOfAdress) : (typeOfAdress ?? []),
      pointsForts: typeof pointsForts === 'string' ? JSON.parse(pointsForts) : (pointsForts ?? []),
      noteConsomables: noteConsomables !== undefined ? parseFloat(noteConsomables) : undefined,
      noteLieu: noteLieu !== undefined ? parseFloat(noteLieu) : undefined,
      webSiteLink: webSiteLink || undefined,
      googleMapsLink: googleMapsLink || '',
      mainPicSrc: '',
      additionalPicsSrc: []
    }

    data.push(newAddress)
    addressesCache = data
    saveAddressesLocal(data)

    res.status(201).json(newAddress)
  },

  update: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params

    const now = Date.now()
    let data = addressesCache

    if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
      loadAddressesLocal()
      data = addresses
      addressesCache = data
      lastCacheTime = now
    }

    const addressIndex = data.findIndex((a) => a.id === parseInt(id))

    if (addressIndex === -1) {
      res.status(404).json({ error: 'Address not found' })
      return
    }

    data[addressIndex] = { ...data[addressIndex], ...req.body }
    addressesCache = data
    saveAddressesLocal(data)

    res.json(data[addressIndex])
  },

  delete: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params

    const now = Date.now()
    let data = addressesCache

    if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
      loadAddressesLocal()
      data = addresses
      addressesCache = data
      lastCacheTime = now
    }

    const addressIndex = data.findIndex((a) => a.id === parseInt(id))

    if (addressIndex === -1) {
      res.status(404).json({ error: 'Address not found' })
      return
    }

    data.splice(addressIndex, 1)
    addressesCache = data
    saveAddressesLocal(data)

    res.json({ message: 'Address deleted' })
  }
}

const saveAddressesLocal = (data: Address[]): void => {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf-8')
  } catch (err) {
    console.error('Error saving addresses locally:', err)
  }
}
