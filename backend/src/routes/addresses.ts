import type { Request, Response } from 'express'
import sharp from 'sharp'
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

async function uploadFileToGitHub(
  buffer: Buffer,
  folder: string,
  _filename: string
): Promise<string> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const compressed = await sharp(buffer).rotate().jpeg({ quality: 80 }).toBuffer()

  const uniqueName = `${Date.now()}.jpg`
  const filePath = `${folder}/${uniqueName}`

  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'PUT',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Add address photo ${filePath}`, content: compressed.toString('base64') })
  })

  if (!response.ok) throw new Error(`GitHub upload failed: ${response.statusText}`)

  return `https://cdn.jsdelivr.net/gh/${owner}/${repo}@main/${filePath}`
}

async function deleteFileFromGitHub(url: string): Promise<void> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const match = url.match(/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^@]+@main\/(.+)/)
  if (!match) return
  const filePath = match[1]

  const getResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  if (!getResponse.ok) return
  const { sha } = await getResponse.json() as { sha: string }

  await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Delete address photo ${filePath}`, sha })
  })
}

async function deleteAddressFolderFromGitHub(folder: string): Promise<void> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const listResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${folder}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  if (!listResponse.ok) return
  const files = await listResponse.json() as { path: string; sha: string }[]

  for (const file of files) {
    await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${file.path}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Delete address photo ${file.path}`, sha: file.sha })
    })
  }
}

export const addressesRoutes = {
  getAll: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM addresses').all() as AddressRow[]
    const linkedPhotos = db.prepare('SELECT linked_address_id, url FROM photos WHERE linked_address_id IS NOT NULL AND url != ""').all() as { linked_address_id: number; url: string }[]
    const photosByAddress = linkedPhotos.reduce<Record<number, string[]>>((acc, p) => {
      acc[p.linked_address_id] = [...(acc[p.linked_address_id] ?? []), p.url]
      return acc
    }, {})
    res.json(rows.map(row => {
      const address = rowToAddress(row)
      address.additionalPicsSrc = [...address.additionalPicsSrc, ...(photosByAddress[row.id] ?? [])]
      return address
    }))
  },

  getById: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM addresses WHERE id = ?').get(parseInt(id)) as AddressRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Address not found' })
      return
    }
    const address = rowToAddress(row)
    const linked = db.prepare('SELECT url FROM photos WHERE linked_address_id = ? AND url != ""').all(row.id) as { url: string }[]
    address.additionalPicsSrc = [...address.additionalPicsSrc, ...linked.map(p => p.url)]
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

      // Upload des photos sur GitHub
      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      if (files && (files.mainPic?.length || files.additionalPics?.length)) {
        const githubFolder = `adresses/${newId}`

        if (files.mainPic?.[0]) {
          try {
            newAddress.mainPicSrc = await uploadFileToGitHub(files.mainPic[0].buffer, githubFolder, files.mainPic[0].originalname)
            console.log(`[Addresses] ✅ Uploaded mainPic for address ${newId}`)
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading mainPic:`, err)
          }
        }

        for (const file of files.additionalPics ?? []) {
          try {
            const url = await uploadFileToGitHub(file.buffer, githubFolder, file.originalname)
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

      // Supprimer l'ancienne mainPic de GitHub si elle a changé
      if (existingAddress.mainPicSrc && existingAddress.mainPicSrc !== keepMainPicSrc) {
        try {
          await deleteFileFromGitHub(existingAddress.mainPicSrc)
          console.log(`[Addresses] ✅ Deleted old mainPic from GitHub`)
        } catch (err) {
          console.warn(`[Addresses] ⚠️ Could not delete old mainPic:`, err)
        }
      }

      // Supprimer les additional pics retirées de GitHub
      for (const url of existingAddress.additionalPicsSrc) {
        if (!keepAdditionalPicsSrc.includes(url)) {
          try {
            await deleteFileFromGitHub(url)
            console.log(`[Addresses] ✅ Deleted additional pic from GitHub: ${url}`)
          } catch (err) {
            console.warn(`[Addresses] ⚠️ Could not delete additional pic:`, err)
          }
        }
      }

      // Upload des nouvelles photos
      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const githubFolder = `adresses/${id}`

      let finalMainPicSrc = keepMainPicSrc
      if (files?.newMainPic?.[0]) {
        try {
          finalMainPicSrc = await uploadFileToGitHub(files.newMainPic[0].buffer, githubFolder, files.newMainPic[0].originalname)
          console.log(`[Addresses] ✅ Uploaded new mainPic for address ${id}`)
        } catch (err) {
          console.error(`[Addresses] ⚠️ Error uploading new mainPic:`, err)
        }
      }

      const finalAdditionalPicsSrc = [...keepAdditionalPicsSrc]
      for (const file of files?.newAdditionalPics ?? []) {
        try {
          const url = await uploadFileToGitHub(file.buffer, githubFolder, file.originalname)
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

    // Supprimer le dossier GitHub et son contenu
    try {
      await deleteAddressFolderFromGitHub(`adresses/${id}`)
      console.log(`[Addresses] ✅ Deleted GitHub folder for address ${id}`)
    } catch (err) {
      console.warn(`[Addresses] ⚠️ Could not delete GitHub folder for address ${id}:`, err)
    }

    db.prepare('DELETE FROM addresses WHERE id = ?').run(parseInt(id))

    res.json({ message: 'Address deleted' })
  }
}
