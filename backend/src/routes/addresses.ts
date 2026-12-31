import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, canView, currentUserId, feedVisibilityScope, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'
import { parseIds } from '../lib/parseIds.js'
import { visiblePhotoSql } from '../lib/photoVisibility.js'
import { buildUserSummaries, type UserSummaryRow } from '../lib/userSummaries.js'
import { checkNewAwards } from '../lib/awards.js'
import { copyEntityPhotoOnR2, deleteR2Folder, uploadEntityPhotoToR2 } from '../lib/storage.js'
import { deleteAddressPic, queueAddressThumbs, readyAddressThumbs } from '../lib/addressThumbs.js'
import { getPlanLimits } from '../lib/plans.js'
import { addressPicBytes, checkUserStorageQuota } from '../lib/storageQuota.js'
import { scheduleStoredBytesRefresh } from '../lib/storageUsage.js'

// Nombre maximum d'adresses qu'un utilisateur peut mettre en avant comme "top adresse" sur son
// profil — cartes dédiées à la fin de la section adresses (voir toggleTopAddress ci-dessous).

export interface Address {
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
  // Miniatures prêtes : url d’une photo → url de sa miniature (lib/addressThumbs.ts).
  picThumbs?: Record<string, string>
  description: string
  googleMapsLink: string
  webSiteLink?: string
  noteConsomables?: number
  noteLieu?: number
  visibility?: string
  isTopAddress?: boolean
  // Uniquement renseigné par getById (jointure dédiée) : utilisé pour savoir, côté frontend, si
  // l'adresse consultée appartient à l'utilisateur connecté (ex: fiche adresse ouverte depuis un
  // plan de voyage, où les adresses proposées peuvent appartenir à n'importe qui).
  ownerUsername?: string
}

export interface AddressRow {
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
  pic_thumbs?: Record<string, string | null> | null
  description: string
  googleMapsLink: string
  webSiteLink: string | null
  noteConsomables: number | null
  noteLieu: number | null
  user_id: number | null
  visibility: string
  isTopAddress: boolean
}

export function rowToAddress(row: AddressRow): Address {
  const picThumbs = readyAddressThumbs(row)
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
    ...(picThumbs && { picThumbs }),
    description: row.description,
    googleMapsLink: row.googleMapsLink,
    webSiteLink: row.webSiteLink ?? undefined,
    noteConsomables: row.noteConsomables ?? undefined,
    noteLieu: row.noteLieu ?? undefined,
    visibility: row.visibility,
    isTopAddress: row.isTopAddress
  }
}

// Photos à reprendre d'une autre adresse (« Ajouter à mes adresses ») : `addressId` de la source et
// les URLs gardées dans le formulaire. Ne copie que des photos qui appartiennent vraiment à cette
// adresse, et seulement si le visiteur peut la voir. Une copie qui échoue est sautée (l'adresse est
// quand même créée), comme un envoi de photo raté.
export async function copySourcePhotos(
  req: AuthRequest,
  copyFrom: unknown,
  r2Folder: string
): Promise<{ mainPicSrc: string; additionalPicsSrc: string[] }> {
  const result = { mainPicSrc: '', additionalPicsSrc: [] as string[] }
  if (!copyFrom || typeof copyFrom !== 'object') return result
  const { addressId, mainPicSrc, additionalPicsSrc } = copyFrom as Record<string, unknown>
  const sourceId = Number(addressId)
  if (!Number.isInteger(sourceId)) return result
  const { rows } = await pool.query<AddressRow>('SELECT * FROM addresses WHERE id = $1', [sourceId])
  if (!rows[0] || !(await canView(rows[0], req))) return result
  const source = rowToAddress(rows[0])

  const copy = async (url: string) => {
    try {
      return await copyEntityPhotoOnR2(url, r2Folder)
    } catch (err) {
      console.error('[Addresses] ⚠️ Error copying photo:', err)
      return null
    }
  }
  if (typeof mainPicSrc === 'string' && mainPicSrc && mainPicSrc === source.mainPicSrc) {
    result.mainPicSrc = (await copy(mainPicSrc)) ?? ''
  }
  const wanted = Array.isArray(additionalPicsSrc) ? additionalPicsSrc : []
  for (const url of source.additionalPicsSrc.filter((u) => wanted.includes(u))) {
    const newUrl = await copy(url)
    if (newUrl) result.additionalPicsSrc.push(newUrl)
  }
  return result
}

// Panneau « Adresses de la communauté » (page Adresses) : plafond de membres renvoyés, largement
// au-dessus du nombre de comptes actuel.
const OWNERS_LIMIT = 500
// Villes les plus représentées affichées sous chaque membre du panneau.
const OWNER_TOP_PLACES = 3

export interface AddressOwnerRow extends UserSummaryRow {
  count: number
  is_followed: boolean
  top_places: string[]
}

export const addressesRoutes = {
  // Membres (hors soi-même) qui ont au moins une adresse visible par le visiteur — même règle que
  // l'annuaire (feedVisibilityScope : public, ou « abonnés » des comptes suivis), donc le compteur
  // correspond à ce que la page Adresses de la personne affichera. Comptes suivis d'abord, puis
  // les plus fournis.
  getOwners: async (req: AuthRequest, res: Response): Promise<void> => {
    const viewerId = currentUserId(req)
    if (viewerId === null) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    try {
      const { where } = await feedVisibilityScope(req, 'a')
      const { rows } = await pool.query<AddressOwnerRow>(
        `WITH visible AS (
           SELECT a.user_id, COALESCE(NULLIF(a.city, ''), NULLIF(a.country, '')) AS place
           FROM addresses a WHERE ${where} AND a.user_id <> $1
         ),
         counts AS (SELECT user_id, COUNT(*)::int AS count FROM visible GROUP BY user_id),
         places AS (
           SELECT user_id, place, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY COUNT(*) DESC, place) AS rn
           FROM visible WHERE place IS NOT NULL GROUP BY user_id, place
         )
         SELECT u.id, u.username, u.display_name, u.avatar_url, u.bio, u.interests, c.count,
           EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followed_id = u.id) AS is_followed,
           COALESCE((SELECT array_agg(p.place ORDER BY p.rn) FROM places p WHERE p.user_id = u.id AND p.rn <= $2), '{}') AS top_places
         FROM counts c JOIN users u ON u.id = c.user_id
         ORDER BY is_followed DESC, c.count DESC, u.username ASC
         LIMIT $3`,
        [viewerId, OWNER_TOP_PLACES, OWNERS_LIMIT]
      )
      // Même carte que l'annuaire Explorer (vitrine, badges, bio…), complétée par les adresses.
      const summaries = await buildUserSummaries(req, rows, { withFeaturedPhotos: false })
      res.json(summaries.map((summary, i) => ({
        ...summary,
        count: rows[i]!.count,
        isFollowed: rows[i]!.is_followed,
        topPlaces: rows[i]!.top_places
      })))
    } catch (error) {
      res.status(500).json({ error: 'Failed to list address owners', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },


  getAll: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    // Filtres facultatifs : `ids=1,2` (adresses liées aux notes d'un album) et `top=1` (top adresses
    // d'un profil), pour ne pas renvoyer toute la liste. Ils ne font que réduire ce que la visibilité permet.
    const ids = typeof req.query.ids === 'string' ? parseIds(req.query.ids) : null
    if (ids && !ids.length) {
      res.json([])
      return
    }
    const { where, params: scopeParams } = await visibilityScope(req, targetUserId)
    const params = [...scopeParams]
    // Parenthèses : la visibilité contient un OR.
    let sql = `SELECT * FROM addresses WHERE (${where})`
    if (ids) {
      params.push(ids)
      sql += ` AND id = ANY($${params.length}::int[])`
    }
    if (req.query.top === '1') sql += ' AND "isTopAddress"'
    const { rows } = await pool.query<AddressRow>(sql, params)

    // Miniatures manquantes : créées en arrière-plan, prêtes au prochain affichage.
    queueAddressThumbs(rows)

    // Scopé aux adresses réellement renvoyées ci-dessus (pas une jointure globale sur toute la
    // table `photos`) : sinon cette requête grossit avec CHAQUE photo liée de TOUS les
    // utilisateurs, sur chaque appel de `/api/addresses`, sans rapport avec ce qui est affiché.
    const addressIds = rows.map(row => row.id)
    const photosByAddress: Record<number, string[]> = {}
    if (addressIds.length > 0) {
      // Seulement les photos que le visiteur peut voir (album ET photo, cf. lib/photoVisibility.ts)
      const viewerId = currentUserId(req)
      const { rows: linkedPhotos } = await pool.query<{ linked_address_id: number; url: string }>(
        `SELECT p.linked_address_id, p.url FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
          WHERE p.linked_address_id = ANY($1) AND p.url != '' AND ${visiblePhotoSql('p', 'v', viewerId !== null ? '$2' : null)}`,
        viewerId !== null ? [addressIds, viewerId] : [addressIds]
      )
      for (const p of linkedPhotos) {
        photosByAddress[p.linked_address_id] = [...(photosByAddress[p.linked_address_id] ?? []), p.url]
      }
    }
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
    const viewerId = currentUserId(req)
    const { rows: linked } = await pool.query<{ url: string }>(
      `SELECT p.url FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
        WHERE p.linked_address_id = $1 AND p.url != '' AND ${visiblePhotoSql('p', 'v', viewerId !== null ? '$2' : null)}`,
      viewerId !== null ? [rows[0].id, viewerId] : [rows[0].id]
    )
    const { rows: ownerRows } = await pool.query<{ username: string }>(
      'SELECT username FROM users WHERE id = $1', [rows[0].user_id]
    )
    res.json({ ...rowToAddress(rows[0]), linkedVoyagePhotos: linked.map(p => p.url), ownerUsername: ownerRows[0]?.username })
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

      // Quota de stockage : photos envoyées et photos copiées depuis l'adresse de quelqu'un d'autre.
      const sentFiles = Object.values((req.files ?? {}) as Record<string, Express.Multer.File[]>).flat()
      const copyFrom = adresseData.copyFrom
      const copiedCount = (copyFrom?.mainPicSrc ? 1 : 0) + (Array.isArray(copyFrom?.additionalPicsSrc) ? copyFrom.additionalPicsSrc.length : 0)
      if (sentFiles.length || copiedCount) {
        const newBytes = sentFiles.reduce((sum, f) => sum + addressPicBytes(f.size), 0) + copiedCount * addressPicBytes()
        const quotaError = await checkUserStorageQuota(ownerId, newBytes)
        if (quotaError) {
          res.status(400).json(quotaError)
          return
        }
      }

      // Les adresses n'ont pas de notion de confidentialité (contrairement aux albums/photos) —
      // toujours publiques, quoi que le client envoie.
      const visibility = 'public'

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

      const r2Folder = `adresses/${newId}`

      // « Ajouter à mes adresses » depuis l'adresse de quelqu'un d'autre : photos qu'il a gardées
      // dans le formulaire, copiées dans le dossier de la nouvelle adresse (copie indépendante).
      // Seules les photos de l'adresse source, et si le visiteur a le droit de la voir.
      const copied = await copySourcePhotos(req, adresseData.copyFrom, r2Folder)
      if (copied.mainPicSrc || copied.additionalPicsSrc.length) {
        newAddress.mainPicSrc = copied.mainPicSrc
        newAddress.additionalPicsSrc.push(...copied.additionalPicsSrc)
      }

      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      if (files && (files.mainPic?.length || files.additionalPics?.length)) {
        if (files.mainPic?.[0]) {
          try {
            newAddress.mainPicSrc = await uploadEntityPhotoToR2(files.mainPic[0].buffer, r2Folder)
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading mainPic:`, err)
          }
        }
        for (const file of files.additionalPics ?? []) {
          try {
            newAddress.additionalPicsSrc.push(await uploadEntityPhotoToR2(file.buffer, r2Folder))
          } catch (err) {
            console.error(`[Addresses] ⚠️ Error uploading additionalPic:`, err)
          }
        }
      }
      if (newAddress.mainPicSrc || newAddress.additionalPicsSrc.length) {
        scheduleStoredBytesRefresh()
        await pool.query(
          'UPDATE addresses SET "mainPicSrc" = $1, "additionalPicsSrc" = $2 WHERE id = $3',
          [newAddress.mainPicSrc, JSON.stringify(newAddress.additionalPicsSrc), newId]
        )
        queueAddressThumbs([{ id: newId, mainPicSrc: newAddress.mainPicSrc, additionalPicsSrc: JSON.stringify(newAddress.additionalPicsSrc) }])
      }

      void checkNewAwards(currentUserId(req))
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
      // Quota de stockage du propriétaire, vérifié avant de supprimer les photos retirées.
      const sentFiles = Object.values((req.files ?? {}) as Record<string, Express.Multer.File[]>).flat()
      if (sentFiles.length) {
        const quotaError = await checkUserStorageQuota(rows[0].user_id, sentFiles.reduce((sum, f) => sum + addressPicBytes(f.size), 0))
        if (quotaError) {
          res.status(400).json(quotaError)
          return
        }
      }
      const existingAddress = rowToAddress(rows[0])

      const keepMainPicSrc: string = adresseData.keepMainPicSrc ?? existingAddress.mainPicSrc
      const keepAdditionalPicsSrc: string[] = adresseData.keepAdditionalPicsSrc ?? existingAddress.additionalPicsSrc

      if (existingAddress.mainPicSrc && existingAddress.mainPicSrc !== keepMainPicSrc) {
        await deleteAddressPic(existingAddress.mainPicSrc).catch(err => console.warn('[Addresses] ⚠️ Could not delete old mainPic:', err))
      }
      for (const url of existingAddress.additionalPicsSrc) {
        if (!keepAdditionalPicsSrc.includes(url)) {
          await deleteAddressPic(url).catch(err => console.warn('[Addresses] ⚠️ Could not delete additional pic:', err))
        }
      }

      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const r2Folder = `adresses/${id}`
      scheduleStoredBytesRefresh()

      let finalMainPicSrc = keepMainPicSrc
      if (files?.newMainPic?.[0]) {
        try {
          finalMainPicSrc = await uploadEntityPhotoToR2(files.newMainPic[0].buffer, r2Folder)
        } catch (err) {
          console.error(`[Addresses] ⚠️ Error uploading new mainPic:`, err)
        }
      }

      const finalAdditionalPicsSrc = [...keepAdditionalPicsSrc]
      for (const file of files?.newAdditionalPics ?? []) {
        try {
          finalAdditionalPicsSrc.push(await uploadEntityPhotoToR2(file.buffer, r2Folder))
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
        // Les adresses n'ont pas de notion de confidentialité — toujours publiques.
        visibility: 'public'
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
      queueAddressThumbs([{ ...rows[0], mainPicSrc: updatedAddress.mainPicSrc, additionalPicsSrc: JSON.stringify(updatedAddress.additionalPicsSrc) }])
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
      await deleteR2Folder(`adresses/${id}`)
      console.log(`[Addresses] ✅ Deleted R2 folder for address ${id}`)
    } catch (err) {
      console.warn(`[Addresses] ⚠️ Could not delete R2 folder for address ${id}:`, err)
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
      if (!rows[0].isTopAddress) {
        const { rows: countRows } = await pool.query<{ count: string }>(
          'SELECT COUNT(*) FROM addresses WHERE user_id = $1 AND "isTopAddress" = TRUE',
          [rows[0].user_id]
        )
        // Selon l'offre (lib/plans.ts : 6 / 12).
        const maxTop = (await getPlanLimits(currentUserId(req))).topAddresses
        if (Number(countRows[0]?.count ?? 0) >= maxTop) {
          res.status(400).json({
            error: `Vous avez déjà ${maxTop} adresses mises en avant — retirez-en une avant d'en ajouter une nouvelle`,
            reason: 'top_addresses_full'
          })
          return
        }
      }
    }
    await pool.query('UPDATE addresses SET "isTopAddress" = $1 WHERE id = $2', [!!isTopAddress, parseInt(id)])
    res.json({ id: rows[0].id, isTopAddress: !!isTopAddress })
  }
}
