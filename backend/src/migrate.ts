import fs from 'fs'
import path from 'path'
import db from './db.js'

const dataRoot = process.cwd()

// ── Addresses ────────────────────────────────────────────────────────────────

const adressesPath = path.join(dataRoot, 'data/adresses/dataAdresses.json')
if (fs.existsSync(adressesPath)) {
  const addresses = JSON.parse(fs.readFileSync(adressesPath, 'utf-8'))
  const insert = db.prepare(`
    INSERT OR IGNORE INTO addresses
      (id, typeOfAdress, title, pointsForts, locationName, country, city,
       latitude, longitude, mainPicSrc, additionalPicsSrc, description,
       googleMapsLink, webSiteLink, noteConsomables, noteLieu)
    VALUES
      (@id, @typeOfAdress, @title, @pointsForts, @locationName, @country, @city,
       @latitude, @longitude, @mainPicSrc, @additionalPicsSrc, @description,
       @googleMapsLink, @webSiteLink, @noteConsomables, @noteLieu)
  `)
  db.transaction(() => {
    for (const a of addresses) {
      insert.run({
        ...a,
        city: a.city ?? null,
        typeOfAdress: JSON.stringify(a.typeOfAdress ?? []),
        pointsForts: JSON.stringify(a.pointsForts ?? []),
        additionalPicsSrc: JSON.stringify(a.additionalPicsSrc ?? []),
        webSiteLink: a.webSiteLink ?? null,
        noteConsomables: a.noteConsomables ?? null,
        noteLieu: a.noteLieu ?? null
      })
    }
  })()
  console.log(`[Migrate] ✅ Addresses : ${addresses.length} enregistrements`)
} else {
  console.warn(`[Migrate] ⚠️  Fichier introuvable : ${adressesPath}`)
}

// ── Voyages + Photos ─────────────────────────────────────────────────────────

const voyagesPath = path.join(dataRoot, 'data/voyages/dataVoyages.json')
if (fs.existsSync(voyagesPath)) {
  const voyages = JSON.parse(fs.readFileSync(voyagesPath, 'utf-8'))

  const insertVoyage = db.prepare(`
    INSERT OR IGNORE INTO voyages
      (id, folder, type, title, resume, country, locations,
       startDate, endDate, participants, picture, notes)
    VALUES
      (@id, @folder, @type, @title, @resume, @country, @locations,
       @startDate, @endDate, @participants, @picture, @notes)
  `)
  db.transaction(() => {
    for (const v of voyages) {
      insertVoyage.run({
        id: v.id,
        folder: v.folder,
        type: v.type ?? 'voyage',
        title: v.title,
        resume: v.resume ?? null,
        country: v.country ?? null,
        locations: JSON.stringify(v.locations ?? []),
        startDate: v.startDate ?? null,
        endDate: v.endDate ?? null,
        participants: JSON.stringify(v.participants ?? []),
        picture: v.picture ?? '',
        notes: v.notes ? JSON.stringify(v.notes) : null
      })
    }
  })()
  console.log(`[Migrate] ✅ Voyages   : ${voyages.length} enregistrements`)

  // Photos par voyage
  const insertPhoto = db.prepare(`
    INSERT OR IGNORE INTO photos
      (voyage_folder, photo_id, title, thumb, full, type, latitude, longitude,
       size, date, time, publicId, isDisplayedOnHomePage, isMain,
       cameraModel, largeurPX, longueurPX, sizeLevel)
    VALUES
      (@voyage_folder, @photo_id, @title, @thumb, @full, @type, @latitude, @longitude,
       @size, @date, @time, @publicId, @isDisplayedOnHomePage, @isMain,
       @cameraModel, @largeurPX, @longueurPX, @sizeLevel)
  `)
  let totalPhotos = 0
  for (const v of voyages) {
    const dataPhotosPath = path.join(dataRoot, `data/voyages/${v.folder}/dataPhotos.json`)
    if (!fs.existsSync(dataPhotosPath)) {
      continue
    }
    const photos = JSON.parse(fs.readFileSync(dataPhotosPath, 'utf-8'))
    db.transaction(() => {
      for (const p of photos) {
        insertPhoto.run({
          voyage_folder: v.folder,
          photo_id: p.id,
          title: p.title,
          thumb: p.thumb ?? '',
          full: p.full ?? '',
          type: p.type ?? 'image',
          latitude: p.latitude ?? 0,
          longitude: p.longitude ?? 0,
          size: p.size ?? 0,
          date: p.date ?? '',
          time: p.time ?? null,
          publicId: p.publicId ?? null,
          isDisplayedOnHomePage: p.isDisplayedOnHomePage ? 1 : 0,
          isMain: p.isMain ? 1 : 0,
          cameraModel: p.cameraModel ?? '',
          largeurPX: p.largeurPX ?? 0,
          longueurPX: p.longueurPX ?? 0,
          sizeLevel: p.sizeLevel ?? 1
        })
      }
    })()
    totalPhotos += photos.length
  }
  console.log(`[Migrate] ✅ Photos    : ${totalPhotos} enregistrements`)
} else {
  console.warn(`[Migrate] ⚠️  Fichier introuvable : ${voyagesPath}`)
}

// ── Lieux ────────────────────────────────────────────────────────────────────

const lieuxPath = path.join(dataRoot, 'data/lieux/dataLieux.json')
if (fs.existsSync(lieuxPath)) {
  const lieux = JSON.parse(fs.readFileSync(lieuxPath, 'utf-8'))
  const insert = db.prepare(`
    INSERT OR IGNORE INTO lieux
      (id, nom, nomNormalise, latitude, longitude, pays, stats,
       titreAffiche, histoire, culture, interetsAVisiter)
    VALUES
      (@id, @nom, @nomNormalise, @latitude, @longitude, @pays, @stats,
       @titreAffiche, @histoire, @culture, @interetsAVisiter)
  `)
  db.transaction(() => {
    for (const l of lieux) {
      insert.run({
        id: l.id,
        nom: l.nom,
        nomNormalise: l.nomNormalise,
        latitude: parseFloat(l.latitude) || 0,
        longitude: parseFloat(l.longitude) || 0,
        pays: l.pays ?? null,
        stats: JSON.stringify(l.stats ?? {}),
        titreAffiche: l.titreAffiche ?? null,
        histoire: l.histoire ?? null,
        culture: l.culture ?? null,
        interetsAVisiter: l.interetsAVisiter ?? null
      })
    }
  })()
  console.log(`[Migrate] ✅ Lieux     : ${lieux.length} enregistrements`)
} else {
  console.warn(`[Migrate] ⚠️  Fichier introuvable : ${lieuxPath}`)
}

console.log('[Migrate] 🎉 Migration terminée !')
db.close()
