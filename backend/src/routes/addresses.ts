import type { Response } from 'express'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, canView, currentUserId, normalizeVisibility, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'

// Nombre maximum d'adresses qu'un utilisateur peut mettre en avant comme "top adresse" sur son
// profil — cartes dédiées à la fin de la section adresses (voir toggleTopAddress ci-dessous).
const MAX_TOP_ADDRESSES = 6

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
  visibility?: string
  isTopAddress?: boolean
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
  user_id: number | null
  visibility: string
  isTopAddress: boolean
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
    noteLieu: row.noteLieu ?? undefined,
    visibility: row.visibility,
    isTopAddress: row.isTopAddress
  }
}

async function uploadFileToGitHub(buffer: Buffer, folder: string, _filename: string): Promise<string> {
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
  getAll: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    const { where, params } = await visibilityScope(req, targetUserId)
    const { rows } = await pool.query<AddressRow>(`SELECT * FROM addresses WHERE ${where}`, params)
    const { rows: linkedPhotos } = await pool.query<{ linked_address_id: number; url: string }>(
      `SELECT linked_address_id, url FROM photos WHERE linked_address_id IS NOT NULL AND url != ''`
    )
    const photosByAddress = linkedPhotos.reduce<Record<number, string[]>>((acc, p) => {
      acc[p.linked_address_id] = [...(acc[p.linked_address_id] ?? []), p.url]
      return acc
    }, {})
    res.json(rows.map(row => ({
      ...rowToAddress(row),
      linkedVoyagePhotos: photosByAddress[row.id] ?? [],
    })))
  },

  getById: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<AddressRow>('SELECT * FROM addresses WHERE id = $1', [parseInt(id)])
    if (!rows[0] || !(await canView(rows[0], req))) {
      res.status(404).json({ error: 'Address not found' })
      return
    }
    const { rows: linked } = await pool.query<{ url: string }>(
      `SELECT url FROM photos WHERE linked_address_id = $1 AND url != ''`, [rows[0].id]
    )
    res.json({ ...rowToAddress(rows[0]), linkedVoyagePhotos: linked.map(p => p.url) })
  },

  create: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      let adresseData = req.body.adresseData
      if (typeof adresseData === 'string') adresseData = JSON.parse(adresseData)
      if (typeof adresseData?.typeOfAdress === 'string') adresseData.typeOfAdress = JSON.parse(adresseData.typeOfAdress)
      if (typeof adresseData?.pointsForts === 'string') adresseData.pointsForts = JSON.parse(adresseData.pointsForts)

      const { title, locationName, country, city, latitude, longitude, description,
        typeOfAdress, pointsForts, noteConsomables, noteLieu, webSiteLink, googleMapsLink } = adresseData

      const ownerId = currentUserId(req)

      // Scopé au propriétaire : chaque utilisateur a son propre carnet d'adresses indépendant, ce
      // garde-fou évite seulement qu'UN MÊME utilisateur double sa propre adresse — il ne doit pas
      // empêcher deux utilisateurs différents d'avoir chacun leur fiche pour le même lieu.
      const { rows: dup } = await pool.query(
        'SELECT id FROM addresses WHERE lower(title) = lower($1) AND lower("locationName") = lower($2) AND user_id = $3',
        [title ?? '', locationName ?? '', ownerId]
      )
      if (dup[0]) {
        res.status(409).json({ error: `Une adresse "${title}" à "${locationName}" existe déjà dans votre carnet d'adresses.` })
        return
      }

      const visibility = normalizeVisibility(adresseData.visibility)

      const { rows } = await pool.query<{ id: number }>(
        `INSERT INTO addresses
          ("typeOfAdress", title, "pointsForts", "locationName", country, city,
           latitude, longitude, "mainPicSrc", "additionalPicsSrc", description,
           "googleMapsLink", "webSiteLink", "noteConsomables", "noteLieu", user_id, visibility)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
        [JSON.stringify(typeOfAdress ?? []), title, JSON.stringify(pointsForts ?? []),
         locationName, country, city ?? null,
         typeof latitude === 'string' ? parseFloat(latitude) : latitude,
         typeof longitude === 'string' ? parseFloat(longitude) : longitude,
         '', '[]', description, googleMapsLink || '',
         webSiteLink || null,
         noteConsomables !== undefined ? parseFloat(noteConsomables) : null,
         noteLieu !== undefined ? parseFloat(noteLieu) : null,
         ownerId, visibility]
      )

      const newId = rows[0].id
      const newAddress: Address = {
        id: newId, title, locationName, country, city,
        latitude: typeof latitude === 'string' ? parseFloat(latitude) : latitude,
        longitude: typeof longitude === 'string' ? parseFloat(longitude) : longitude,
        description, typeOfAdress: typeOfAdress ?? [], pointsForts: pointsForts ?? [],
        noteConsomables: noteConsomables !== undefined ? parseFloat(noteConsomables) : undefined,
        noteLieu: noteLieu !== undefined ? parseFloat(noteLieu) : undefined,
        webSiteLink: webSiteLink || undefined, googleMapsLink: googleMapsLink || '',
        mainPicSrc: '', additionalPicsSrc: [], visibility
      }

      console.log(`[Addresses] ✅ Created address: ${newId}`)

      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      if (files && (files.mainPic?.length || files.additionalPics?.length)) {
        const githubFolder = `adresses/${newId}`
        if (files.mainPic?.[0]) {
          try {
            newAddress.mainPicSrc = await uploadFileToGitHub(files.mainPic[0].buffer, githubFolder, files.mainPic[0].originalname)
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading mainPic:`, err)
          }
        }
        for (const file of files.additionalPics ?? []) {
          try {
            newAddress.additionalPicsSrc.push(await uploadFileToGitHub(file.buffer, githubFolder, file.originalname))
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading additionalPic:`, err)
          }
        }
        await pool.query(
          'UPDATE addresses SET "mainPicSrc" = $1, "additionalPicsSrc" = $2 WHERE id = $3',
          [newAddress.mainPicSrc, JSON.stringify(newAddress.additionalPicsSrc), newId]
        )
      }

      res.status(201).json(newAddress)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Addresses] ❌ Error creating address: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create address: ${errorMessage}` })
    }
  },

  update: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params

      let adresseData = req.body.adresseData
      if (typeof adresseData === 'string') adresseData = JSON.parse(adresseData)
      if (!adresseData) adresseData = req.body
      if (typeof adresseData?.typeOfAdress === 'string') adresseData.typeOfAdress = JSON.parse(adresseData.typeOfAdress)
      if (typeof adresseData?.pointsForts === 'string') adresseData.pointsForts = JSON.parse(adresseData.pointsForts)
      if (typeof adresseData?.keepAdditionalPicsSrc === 'string') adresseData.keepAdditionalPicsSrc = JSON.parse(adresseData.keepAdditionalPicsSrc)

      const { rows } = await pool.query<AddressRow>('SELECT * FROM addresses WHERE id = $1', [parseInt(id)])
      if (!rows[0]) {
        res.status(404).json({ error: 'Address not found' })
        return
      }
      if (!canMutate(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this address' })
        return
      }
      const existingAddress = rowToAddress(rows[0])

      const keepMainPicSrc: string = adresseData.keepMainPicSrc ?? existingAddress.mainPicSrc
      const keepAdditionalPicsSrc: string[] = adresseData.keepAdditionalPicsSrc ?? existingAddress.additionalPicsSrc

      if (existingAddress.mainPicSrc && existingAddress.mainPicSrc !== keepMainPicSrc) {
        await deleteFileFromGitHub(existingAddress.mainPicSrc).catch(err => console.warn('[Addresses] ⚠️ Could not delete old mainPic:', err))
      }
      for (const url of existingAddress.additionalPicsSrc) {
        if (!keepAdditionalPicsSrc.includes(url)) {
          await deleteFileFromGitHub(url).catch(err => console.warn('[Addresses] ⚠️ Could not delete additional pic:', err))
        }
      }

      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const githubFolder = `adresses/${id}`

      let finalMainPicSrc = keepMainPicSrc
      if (files?.newMainPic?.[0]) {
        try {
          finalMainPicSrc = await uploadFileToGitHub(files.newMainPic[0].buffer, githubFolder, files.newMainPic[0].originalname)
        } catch (err) {
          console.error(`[Addresses] ⚠️ Error uploading new mainPic:`, err)
        }
      }

      const finalAdditionalPicsSrc = [...keepAdditionalPicsSrc]
      for (const file of files?.newAdditionalPics ?? []) {
        try {
          finalAdditionalPicsSrc.push(await uploadFileToGitHub(file.buffer, githubFolder, file.originalname))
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
        additionalPicsSrc: finalAdditionalPicsSrc,
        visibility: normalizeVisibility(adresseData.visibility)
      }
      // Une "top adresse" (mise en avant sur le profil, visible par tous) ne peut pas rester
      // marquée comme telle si l'adresse devient privée/abonnés seulement — même logique que la
      // cascade équivalente sur les photos "à la une" (modifyVoyageInDataVoyages).
      if (updatedAddress.visibility !== 'public') {
        updatedAddress.isTopAddress = false
      }

      await pool.query(
        `UPDATE addresses SET
          "typeOfAdress" = $1, title = $2, "pointsForts" = $3, "locationName" = $4,
          country = $5, city = $6, latitude = $7, longitude = $8,
          "mainPicSrc" = $9, "additionalPicsSrc" = $10, description = $11,
          "googleMapsLink" = $12, "webSiteLink" = $13, "noteConsomables" = $14, "noteLieu" = $15,
          visibility = $16, "isTopAddress" = $17
         WHERE id = $18`,
        [JSON.stringify(updatedAddress.typeOfAdress), updatedAddress.title,
         JSON.stringify(updatedAddress.pointsForts), updatedAddress.locationName,
         updatedAddress.country, updatedAddress.city ?? null,
         updatedAddress.latitude, updatedAddress.longitude,
         updatedAddress.mainPicSrc, JSON.stringify(updatedAddress.additionalPicsSrc),
         updatedAddress.description, updatedAddress.googleMapsLink,
         updatedAddress.webSiteLink ?? null,
         updatedAddress.noteConsomables ?? null, updatedAddress.noteLieu ?? null,
         updatedAddress.visibility, updatedAddress.isTopAddress ?? false,
         parseInt(id)]
      )
      console.log(`[Addresses] ✅ Updated address: ${id}`)
      res.json(updatedAddress)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Addresses] ❌ Error updating address: ${errorMessage}`)
      res.status(500).json({ error: `Failed to update address: ${errorMessage}` })
    }
  },

  delete: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<AddressRow>('SELECT * FROM addresses WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Address not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to delete this address' })
      return
    }
    try {
      await deleteAddressFolderFromGitHub(`adresses/${id}`)
      console.log(`[Addresses] ✅ Deleted GitHub folder for address ${id}`)
    } catch (err) {
      console.warn(`[Addresses] ⚠️ Could not delete GitHub folder for address ${id}:`, err)
    }
    await pool.query('DELETE FROM addresses WHERE id = $1', [parseInt(id)])
    res.json({ message: 'Address deleted' })
  },

  toggleTopAddress: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { isTopAddress } = req.body as { isTopAddress?: boolean }
    const { rows } = await pool.query<AddressRow>('SELECT * FROM addresses WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Address not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this address' })
      return
    }
    if (isTopAddress) {
      // Une "top adresse" est affichée à tous les visiteurs du profil, hors de tout contexte
      // d'abonnement — seules les adresses publiques sont donc éligibles (même règle que les
      // photos "à la une", voir modifyPhotoMeta dans voyages.ts).
      if (rows[0].visibility !== 'public') {
        res.status(400).json({ error: 'Seule une adresse publique peut être mise en avant sur le profil' })
        return
      }
      if (!rows[0].isTopAddress) {
        const { rows: countRows } = await pool.query<{ count: string }>(
          'SELECT COUNT(*) FROM addresses WHERE user_id = $1 AND "isTopAddress" = TRUE',
          [rows[0].user_id]
        )
        if (Number(countRows[0]?.count ?? 0) >= MAX_TOP_ADDRESSES) {
          res.status(400).json({ error: `Vous avez déjà ${MAX_TOP_ADDRESSES} adresses mises en avant — retirez-en une avant d'en ajouter une nouvelle` })
          return
        }
      }
    }
    await pool.query('UPDATE addresses SET "isTopAddress" = $1 WHERE id = $2', [!!isTopAddress, parseInt(id)])
    res.json({ id: rows[0].id, isTopAddress: !!isTopAddress })
  }
}
