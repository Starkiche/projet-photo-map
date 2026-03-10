import { v2 as cloudinary } from 'cloudinary'
import type { Request, Response } from 'express'
import db from '../db.js'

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

interface AddressRow {
  id: number
  typeOfAdress: string
  title: string
  pointsForts: string
  locationName: string
  country: string
  city: string | null
  latitude: number
  longitude: number
  mainPicSrc: string
  additionalPicsSrc: string
  description: string
  googleMapsLink: string
  webSiteLink: string | null
  noteConsomables: number | null
  noteLieu: number | null
}

interface CloudinaryUploadResult {
  public_id: string
  [key: string]: unknown
}

function rowToAddress(row: AddressRow): Address {
  return {
    id: row.id,
    typeOfAdress: JSON.parse(row.typeOfAdress),
    title: row.title,
    pointsForts: JSON.parse(row.pointsForts),
    locationName: row.locationName,
    country: row.country,
    city: row.city ?? undefined,
    latitude: row.latitude,
    longitude: row.longitude,
    mainPicSrc: row.mainPicSrc,
    additionalPicsSrc: JSON.parse(row.additionalPicsSrc),
    description: row.description,
    googleMapsLink: row.googleMapsLink,
    webSiteLink: row.webSiteLink ?? undefined,
    noteConsomables: row.noteConsomables ?? undefined,
    noteLieu: row.noteLieu ?? undefined
  }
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

export const addressesRoutes = {
  getAll: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM addresses').all() as AddressRow[]
    res.json(rows.map(rowToAddress))
  },

  getById: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM addresses WHERE id = ?').get(parseInt(id)) as AddressRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Address not found' })
      return
    }
    res.json(rowToAddress(row))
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

      // Vérifier les doublons
      const duplicate = db.prepare(
        'SELECT id FROM addresses WHERE lower(title) = lower(?) AND lower(locationName) = lower(?)'
      ).get(title ?? '', locationName ?? '')
      if (duplicate) {
        res.status(409).json({ error: `Une adresse "${title}" à "${locationName}" existe déjà.` })
        return
      }

      const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM addresses').get() as { maxId: number | null }
      const newId = (maxIdRow.maxId ?? 0) + 1

      const newAddress: Address = {
        id: newId,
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

      db.prepare(`
        INSERT INTO addresses
          (id, typeOfAdress, title, pointsForts, locationName, country, city,
           latitude, longitude, mainPicSrc, additionalPicsSrc, description,
           googleMapsLink, webSiteLink, noteConsomables, noteLieu)
        VALUES
          (@id, @typeOfAdress, @title, @pointsForts, @locationName, @country, @city,
           @latitude, @longitude, @mainPicSrc, @additionalPicsSrc, @description,
           @googleMapsLink, @webSiteLink, @noteConsomables, @noteLieu)
      `).run({
        ...newAddress,
        city: newAddress.city ?? null,
        typeOfAdress: JSON.stringify(newAddress.typeOfAdress),
        pointsForts: JSON.stringify(newAddress.pointsForts),
        additionalPicsSrc: JSON.stringify(newAddress.additionalPicsSrc),
        webSiteLink: newAddress.webSiteLink ?? null,
        noteConsomables: newAddress.noteConsomables ?? null,
        noteLieu: newAddress.noteLieu ?? null
      })
      console.log(`[Addresses] ✅ Created address: ${newId}`)

      // Upload des photos sur Cloudinary
      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      if (files && (files.mainPic?.length || files.additionalPics?.length)) {
        const cloudinaryFolder = `photos/adresses/${newId}`

        if (files.mainPic?.[0]) {
          try {
            newAddress.mainPicSrc = await uploadFileToCloudinary(files.mainPic[0].buffer, cloudinaryFolder, files.mainPic[0].originalname)
            console.log(`[Addresses] ✅ Uploaded mainPic for address ${newId}`)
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

        db.prepare(
          'UPDATE addresses SET mainPicSrc = @mainPicSrc, additionalPicsSrc = @additionalPicsSrc WHERE id = @id'
        ).run({
          id: newId,
          mainPicSrc: newAddress.mainPicSrc,
          additionalPicsSrc: JSON.stringify(newAddress.additionalPicsSrc)
        })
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

      const existingRow = db.prepare('SELECT * FROM addresses WHERE id = ?').get(parseInt(id)) as AddressRow | undefined
      if (!existingRow) {
        res.status(404).json({ error: 'Address not found' })
        return
      }
      const existingAddress = rowToAddress(existingRow)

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

      db.prepare(`
        UPDATE addresses SET
          typeOfAdress = @typeOfAdress, title = @title, pointsForts = @pointsForts,
          locationName = @locationName, country = @country, city = @city,
          latitude = @latitude, longitude = @longitude, mainPicSrc = @mainPicSrc,
          additionalPicsSrc = @additionalPicsSrc, description = @description,
          googleMapsLink = @googleMapsLink, webSiteLink = @webSiteLink,
          noteConsomables = @noteConsomables, noteLieu = @noteLieu
        WHERE id = @id
      `).run({
        ...updatedAddress,
        city: updatedAddress.city ?? null,
        typeOfAdress: JSON.stringify(updatedAddress.typeOfAdress),
        pointsForts: JSON.stringify(updatedAddress.pointsForts),
        additionalPicsSrc: JSON.stringify(updatedAddress.additionalPicsSrc),
        webSiteLink: updatedAddress.webSiteLink ?? null,
        noteConsomables: updatedAddress.noteConsomables ?? null,
        noteLieu: updatedAddress.noteLieu ?? null
      })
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

    const row = db.prepare('SELECT id FROM addresses WHERE id = ?').get(parseInt(id))
    if (!row) {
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

    db.prepare('DELETE FROM addresses WHERE id = ?').run(parseInt(id))

    res.json({ message: 'Address deleted' })
  }
}
