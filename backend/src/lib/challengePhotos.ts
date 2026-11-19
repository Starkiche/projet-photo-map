// Photos du Défi quotidien vs. contenu de leurs auteurs (cf. routes/challenges.ts).
//
// Au tirage, chaque image est COPIÉE dans un dossier propre au défi (`photos/challenges/<date>/`) :
// la partie du jour et l'historique ne dépendent plus de l'album (suppression, déplacement…).
//
// La volonté de l'auteur reste respectée : photo ou album supprimé, album passé en privé /
// abonnés, ou « Ne pas utiliser mes photos dans le défi » activé →
//  - défi du jour : la copie reste jusqu'à minuit (heure de Paris), pour que tout le monde joue la
//    même partie (`retire_pending`), puis elle est effacée ;
//  - jours passés : copie effacée tout de suite.
// Une fois effacée (`removed`), la route de la photo sert une image « Photo retirée par son
// auteur » ; réponses et points restent inchangés. Suppression du compte : effacement immédiat,
// même pour le défi du jour.
import pool from '../db.js'
import { pushNotificationInBackground } from './push.js'
import { copyR2Object, deleteR2Object } from './storage.js'

// Date du jour (heure de Paris), format AAAA-MM-JJ.
export const parisDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)

// Copie de l'image d'une photo tirée pour le défi. null si la photo n'a pas d'objet R2 propre
// (photo historique) ou si la copie échoue : le défi garde alors l'URL d'origine.
export async function snapshotChallengePhoto(
  publicId: string | null,
  date: string,
  round: number
): Promise<{ key: string; url: string } | null> {
  if (!publicId) return null
  try {
    const key = `photos/challenges/${date}/${round}-${Date.now().toString(36)}.webp`
    await copyR2Object(publicId, key)
    return { key, url: `${process.env.R2_PUBLIC_URL}/${key}` }
  } catch (error) {
    console.error('[Challenges] ⚠️ Copie de la photo du défi impossible:', publicId, error)
    return null
  }
}

interface RetireTarget {
  photoIds?: number[]
  ownerId?: number
}

const targetClause = (target: RetireTarget): { sql: string; params: unknown[] } => {
  if (target.ownerId !== undefined) return { sql: 'owner_id = $1', params: [target.ownerId] }
  return { sql: 'photo_id = ANY($1::int[])', params: [target.photoIds ?? []] }
}

async function purgeRow(row: { challenge_date: string; round: number; snapshot_key: string | null }): Promise<void> {
  if (row.snapshot_key) {
    await deleteR2Object(row.snapshot_key).catch((e) =>
      console.error('[Challenges] ⚠️ Suppression de la copie du défi impossible:', row.snapshot_key, e)
    )
  }
  await pool.query(
    `UPDATE daily_challenge_photos SET removed = TRUE, retire_pending = FALSE, snapshot_key = NULL, image_url = ''
      WHERE challenge_date = $1 AND round = $2`,
    [row.challenge_date, row.round]
  )
}

// Retire du défi des photos (par ids `photos.id`) ou toutes celles d'un auteur. À appeler AVANT
// de supprimer les lignes `photos` (la clé étrangère passe alors `photo_id` à NULL).
export async function retireChallengePhotos(target: RetireTarget, opts: { immediate?: boolean } = {}): Promise<void> {
  if (target.ownerId === undefined && !target.photoIds?.length) return
  try {
    const { sql, params } = targetClause(target)
    const { rows } = await pool.query<{ challenge_date: string; round: number; snapshot_key: string | null }>(
      `SELECT challenge_date::text AS challenge_date, round, snapshot_key FROM daily_challenge_photos
        WHERE NOT removed AND ${sql}`,
      params
    )
    const today = parisDate()
    for (const row of rows) {
      // Défi du jour avec sa propre copie : reste jouable jusqu'à minuit. Sans copie, l'image
      // d'origine va disparaître avec la photo : retrait immédiat.
      if (!opts.immediate && row.challenge_date === today && row.snapshot_key) {
        await pool.query(
          'UPDATE daily_challenge_photos SET retire_pending = TRUE WHERE challenge_date = $1 AND round = $2',
          [row.challenge_date, row.round]
        )
      } else {
        await purgeRow(row)
      }
    }
  } catch (error) {
    // Ne bloque jamais l'action de l'auteur (suppression, changement de visibilité…).
    console.error('[Challenges] ⚠️ Retrait de photos du défi impossible:', error)
  }
}

// Annule un retrait encore en attente (album repassé en public / auteur qui réautorise le défi
// avant minuit). Sans effet sur une photo déjà effacée.
export async function restoreChallengePhotos(target: RetireTarget): Promise<void> {
  if (target.ownerId === undefined && !target.photoIds?.length) return
  try {
    const { sql, params } = targetClause(target)
    await pool.query(`UPDATE daily_challenge_photos SET retire_pending = FALSE WHERE retire_pending AND NOT removed AND ${sql}`, params)
  } catch (error) {
    console.error('[Challenges] ⚠️ Annulation du retrait impossible:', error)
  }
}

// Efface les copies retirées dont le jour est passé (appelé au tirage du défi et au démarrage).
export async function purgeExpiredChallengePhotos(): Promise<void> {
  try {
    const { rows } = await pool.query<{ challenge_date: string; round: number; snapshot_key: string | null }>(
      `SELECT challenge_date::text AS challenge_date, round, snapshot_key FROM daily_challenge_photos
        WHERE retire_pending AND NOT removed AND challenge_date < $1::date`,
      [parisDate()]
    )
    for (const row of rows) await purgeRow(row)
  } catch (error) {
    console.error('[Challenges] ⚠️ Purge des photos retirées du défi impossible:', error)
  }
}

// Défis tirés avant la mise en place des copies : auteur, photo d'origine et copie de l'image
// (si la photo existe encore). Sans photo ni copie, l'image d'origine a déjà été effacée : retirée.
export async function backfillChallengeSnapshots(): Promise<void> {
  try {
    await pool.query(
      `UPDATE daily_challenge_photos d SET owner_id = p.user_id, source_root_id = COALESCE(p.copied_from, p.id)
         FROM photos p WHERE d.photo_id = p.id AND (d.owner_id IS NULL OR d.source_root_id IS NULL)`
    )
    await pool.query(
      `UPDATE daily_challenge_photos SET removed = TRUE, image_url = ''
        WHERE NOT removed AND snapshot_key IS NULL AND photo_id IS NULL`
    )
    const { rows } = await pool.query<{ challenge_date: string; round: number; publicId: string | null }>(
      `SELECT d.challenge_date::text AS challenge_date, d.round, p."publicId"
         FROM daily_challenge_photos d JOIN photos p ON p.id = d.photo_id
        WHERE NOT d.removed AND d.snapshot_key IS NULL AND p."publicId" IS NOT NULL`
    )
    for (const row of rows) {
      const snapshot = await snapshotChallengePhoto(row.publicId, row.challenge_date, row.round)
      if (!snapshot) continue
      await pool.query(
        'UPDATE daily_challenge_photos SET snapshot_key = $1, image_url = $2 WHERE challenge_date = $3 AND round = $4',
        [snapshot.key, snapshot.url, row.challenge_date, row.round]
      )
    }
    if (rows.length) console.log(`[Challenges] ✅ ${rows.length} photo(s) du défi copiée(s)`)
  } catch (error) {
    console.error('[Challenges] ⚠️ Copie des photos des défis existants impossible:', error)
  }
}

// « Une de vos photos est dans le défi du jour » : une notification par photo tirée (sans auteur
// d'action, cf. NotificationRow.vue).
export async function notifyChallengePhotoOwners(photos: { photoId: number; ownerId: number | null }[]): Promise<void> {
  for (const photo of photos) {
    if (photo.ownerId === null) continue
    try {
      const { rows } = await pool.query<{ id: number }>(
        `INSERT INTO notifications (recipient_id, actor_id, type, target_type, target_id)
         VALUES ($1, NULL, 'challenge_photo', 'photo', $2) RETURNING id`,
        [photo.ownerId, photo.photoId]
      )
      pushNotificationInBackground(rows[0]?.id)
    } catch (error) {
      console.error('[Challenges] ⚠️ Notification de photo tirée impossible:', error)
    }
  }
}
