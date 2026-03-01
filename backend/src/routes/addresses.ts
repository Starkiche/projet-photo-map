import { v2 as cloudinary } from 'cloudinary'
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

interface CloudinaryUploadResult {
  public_id: string
  [key: string]: unknown
}

async function uploadFileToCloudinary(
  buffer: Buffer,
  cloudinaryFolder: string,
  _filename: string
): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || ''
  const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: cloudinaryFolder, resource_type: 'auto' },
      (error, result) => {
        if (error) reject(error)
        else resolve(result as CloudinaryUploadResult)
      }
    )
    uploadStream.end(buffer)
  })
  const publicId = result.public_id || ''
  return `https://res.cloudinary.com/${cloudName}/image/upload/q_auto,f_auto/${publicId}`
}

function extractPublicId(url: string): string {
  const parts = url.split('/upload/')
  if (parts.length < 2) return ''
  return parts[1].split('/').slice(1).join('/')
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
    try {
      let adresseData = req.body.adresseData
      if (typeof adresseData === 'string') {
        adresseData = JSON.parse(adresseData)
      }

      if (typeof adresseData?.typeOfAdress === 'string') {
        adresseData.typeOfAdress = JSON.parse(adresseData.typeOfAdress)
      }
      if (typeof adresseData?.pointsForts === 'string') {
        adresseData.pointsForts = JSON.parse(adresseData.pointsForts)
      }

      const { title, locationName, country, city, latitude, longitude, description,
        typeOfAdress, pointsForts, noteConsomables, noteLieu, webSiteLink, googleMapsLink } = adresseData

      // Charger les données actuelles
      const now = Date.now()
      let data = addressesCache
      if (addressesCache.length === 0 || now - lastCacheTime >= CACHE_DURATION) {
        loadAddressesLocal()
        data = addresses
        addressesCache = data
        lastCacheTime = now
      }

      // Vérifier les doublons
      const duplicate = data.find(
        (a) => a.title.toLowerCase() === (title ?? '').toLowerCase() &&
               a.locationName.toLowerCase() === (locationName ?? '').toLowerCase()
      )
      if (duplicate) {
        res.status(409).json({ error: `Une adresse "${title}" à "${locationName}" existe déjà.` })
        return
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
        typeOfAdress: typeOfAdress ?? [],
        pointsForts: pointsForts ?? [],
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
      console.log(`[Addresses] ✅ Created address: ${newAddress.id}`)

      // Upload des photos sur Cloudinary
      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      if (files && (files.mainPic?.length || files.additionalPics?.length)) {
        const cloudinaryFolder = `photos/adresses/${newAddress.id}`

        if (files.mainPic?.[0]) {
          try {
            newAddress.mainPicSrc = await uploadFileToCloudinary(files.mainPic[0].buffer, cloudinaryFolder, files.mainPic[0].originalname)
            console.log(`[Addresses] ✅ Uploaded mainPic for address ${newAddress.id}`)
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading mainPic:`, err)
          }
        }

        for (const file of files.additionalPics ?? []) {
          try {
            const url = await uploadFileToCloudinary(file.buffer, cloudinaryFolder, file.originalname)
            newAddress.additionalPicsSrc.push(url)
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading additionalPic:`, err)
          }
        }

        // Sauvegarder avec les URLs photos
        const idx = data.findIndex((a) => a.id === newAddress.id)
        if (idx !== -1) {
          data[idx] = newAddress
          addressesCache = data
          saveAddressesLocal(data)
        }
      }

      res.status(201).json(newAddress)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Addresses] ❌ Error creating address: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create address: ${errorMessage}` })
    }
  },

  update: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params

      let adresseData = req.body.adresseData
      if (typeof adresseData === 'string') {
        adresseData = JSON.parse(adresseData)
      }
      if (!adresseData) adresseData = req.body

      if (typeof adresseData?.typeOfAdress === 'string') adresseData.typeOfAdress = JSON.parse(adresseData.typeOfAdress)
      if (typeof adresseData?.pointsForts === 'string') adresseData.pointsForts = JSON.parse(adresseData.pointsForts)
      if (typeof adresseData?.keepAdditionalPicsSrc === 'string') adresseData.keepAdditionalPicsSrc = JSON.parse(adresseData.keepAdditionalPicsSrc)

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

      const existingAddress = data[addressIndex]
      const keepMainPicSrc: string = adresseData.keepMainPicSrc ?? existingAddress.mainPicSrc
      const keepAdditionalPicsSrc: string[] = adresseData.keepAdditionalPicsSrc ?? existingAddress.additionalPicsSrc

      // Supprimer l'ancienne mainPic de Cloudinary si elle a changé
      if (existingAddress.mainPicSrc && existingAddress.mainPicSrc !== keepMainPicSrc) {
        try {
          const publicId = extractPublicId(existingAddress.mainPicSrc)
          if (publicId) await cloudinary.uploader.destroy(publicId)
          console.log(`[Addresses] ✅ Deleted old mainPic from Cloudinary`)
        } catch (err) {
          console.warn(`[Addresses] ⚠️ Could not delete old mainPic:`, err)
        }
      }

      // Supprimer les additional pics retirées de Cloudinary
      for (const url of existingAddress.additionalPicsSrc) {
        if (!keepAdditionalPicsSrc.includes(url)) {
          try {
            const publicId = extractPublicId(url)
            if (publicId) await cloudinary.uploader.destroy(publicId)
            console.log(`[Addresses] ✅ Deleted additional pic from Cloudinary: ${publicId}`)
          } catch (err) {
            console.warn(`[Addresses] ⚠️ Could not delete additional pic:`, err)
          }
        }
      }

      // Upload des nouvelles photos
      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const cloudinaryFolder = `photos/adresses/${id}`

      let finalMainPicSrc = keepMainPicSrc
      if (files?.newMainPic?.[0]) {
        try {
          finalMainPicSrc = await uploadFileToCloudinary(files.newMainPic[0].buffer, cloudinaryFolder, files.newMainPic[0].originalname)
          console.log(`[Addresses] ✅ Uploaded new mainPic for address ${id}`)
        } catch (err) {
          console.error(`[Addresses] ⚠️ Error uploading new mainPic:`, err)
        }
      }

      const finalAdditionalPicsSrc = [...keepAdditionalPicsSrc]
      for (const file of files?.newAdditionalPics ?? []) {
        try {
          const url = await uploadFileToCloudinary(file.buffer, cloudinaryFolder, file.originalname)
          finalAdditionalPicsSrc.push(url)
        } catch (err) {
          console.error(`[Addresses] ⚠️ Error uploading additional pic:`, err)
        }
      }

      const updatedAddress: Address = {
        ...existingAddress,
        title: adresseData.title ?? existingAddress.title,
        locationName: adresseData.locationName ?? existingAddress.locationName,
        country: adresseData.country ?? existingAddress.country,
        city: adresseData.city ?? existingAddress.city,
        latitude: typeof adresseData.latitude === 'string' ? parseFloat(adresseData.latitude) : (adresseData.latitude ?? existingAddress.latitude),
        longitude: typeof adresseData.longitude === 'string' ? parseFloat(adresseData.longitude) : (adresseData.longitude ?? existingAddress.longitude),
        description: adresseData.description ?? existingAddress.description,
        typeOfAdress: adresseData.typeOfAdress ?? existingAddress.typeOfAdress,
        pointsForts: adresseData.pointsForts ?? existingAddress.pointsForts,
        noteConsomables: adresseData.noteConsomables !== undefined ? parseFloat(adresseData.noteConsomables) : existingAddress.noteConsomables,
        noteLieu: adresseData.noteLieu !== undefined ? parseFloat(adresseData.noteLieu) : existingAddress.noteLieu,
        webSiteLink: adresseData.webSiteLink || existingAddress.webSiteLink,
        googleMapsLink: adresseData.googleMapsLink ?? existingAddress.googleMapsLink,
        mainPicSrc: finalMainPicSrc,
        additionalPicsSrc: finalAdditionalPicsSrc
      }

      data[addressIndex] = updatedAddress
      addressesCache = data
      saveAddressesLocal(data)
      console.log(`[Addresses] ✅ Updated address: ${id}`)

      res.json(updatedAddress)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Addresses] ❌ Error updating address: ${errorMessage}`)
      res.status(500).json({ error: `Failed to update address: ${errorMessage}` })
    }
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

    // Supprimer le dossier Cloudinary et son contenu
    const cloudinaryFolder = `photos/adresses/${id}`
    try {
      await cloudinary.api.delete_resources_by_prefix(cloudinaryFolder)
      console.log(`[Addresses] ✅ Deleted Cloudinary resources in folder: ${cloudinaryFolder}`)
      await cloudinary.api.delete_folder(cloudinaryFolder)
      console.log(`[Addresses] ✅ Deleted Cloudinary folder: ${cloudinaryFolder}`)
    } catch (err) {
      console.warn(`[Addresses] ⚠️ Could not delete Cloudinary folder ${cloudinaryFolder}:`, err)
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
