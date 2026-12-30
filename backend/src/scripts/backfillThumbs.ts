import 'dotenv/config'
import pool from '../db.js'
import { generateAddressThumb, missingAddressThumbs, type AddressPicsRow } from '../lib/addressThumbs.js'
import { generateGridThumb, generateRowThumb, needsGridThumb, needsRowThumb, type GridThumbRow, type RowThumbRow } from '../lib/gridThumbs.js'

// Crée d'avance les miniatures manquantes des photos existantes (albums et adresses), depuis le poste
// de développement pour ne pas charger le serveur de prod. Peut être arrêté et relancé : seules les
// miniatures encore manquantes sont créées.
//   npm run thumbs:backfill          → compte seulement, n'écrit rien
//   npm run thumbs:backfill -- --go  → crée les miniatures (base et stockage de backend/.env)

const WORKERS = 4
const go = process.argv.includes('--go')

const { rows: photos } = await pool.query<GridThumbRow & RowThumbRow>(
  `SELECT id, voyage_folder, url, grid_thumb_key, grid_thumb_src, row_thumb_key, row_thumb_src
     FROM photos WHERE url <> '' ORDER BY id DESC`
)
// Colonne `pic_thumbs` créée au démarrage du serveur (server.ts).
const { rows: addresses } = await pool.query<AddressPicsRow>('SELECT id, "mainPicSrc", "additionalPicsSrc", pic_thumbs FROM addresses')

const grid = photos.filter(needsGridThumb).map((p) => () => generateGridThumb(p))
const row = photos.filter(needsRowThumb).map((p) => () => generateRowThumb(p))
const address = addresses.flatMap((a) => missingAddressThumbs(a).map((url) => () => generateAddressThumb(a.id, url)))
console.log(`Miniatures manquantes : ${grid.length} carrées, ${row.length} non recadrées, ${address.length} d'adresses`)

if (go) {
  const jobs = [...address, ...grid, ...row]
  const total = jobs.length
  let done = 0
  let failed = 0
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await job().catch((err) => {
        failed++
        console.error('⚠️', err instanceof Error ? err.message : err)
      })
      if (++done % 100 === 0) console.log(`${done} / ${total}`)
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, work))
  console.log(`Terminé : ${total - failed} traitées, ${failed} en échec (relancer pour réessayer)`)
} else {
  console.log('Rien n’a été écrit. Ajouter « -- --go » pour les créer.')
}
await pool.end()
