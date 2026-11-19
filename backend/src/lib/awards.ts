// Notification « Nouveau badge / succès » : badges à paliers (lib/badges.ts) et succès du Défi
// (lib/challengeAchievements.ts) déjà obtenus, mémorisés dans `user_awards` (une ligne par badge ou
// succès). Après une action qui peut en débloquer un (album, photos, adresse, ajout à une liste,
// défi terminé), checkNewAwards() compare et notifie seulement les nouveaux. Au premier démarrage,
// les badges déjà obtenus sont enregistrés sans notification (seedAwards).
import pool from '../db.js'
import { pushNotificationInBackground } from './push.js'
import { computeBadgeCatalog, type BadgeCounts } from './badges.js'
import { getChallengeAchievements } from './challengeAchievements.js'

interface Award {
  key: string
  kind: 'badge' | 'achievement'
  label: string
  tier?: string
  category?: string
}

// Compteurs du propriétaire lui-même (tout son contenu, quelle que soit la visibilité) : un badge
// obtenu l'est pour lui, même si un visiteur ne voit qu'une partie de ses albums.
async function ownBadgeCounts(userId: number): Promise<BadgeCounts> {
  const [voyages, addresses, geoPhotos, listItems] = await Promise.all([
    pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM voyages WHERE user_id = $1', [userId]),
    pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM addresses WHERE user_id = $1', [userId]),
    pool.query<{ c: string }>(
      `SELECT COUNT(*) AS c FROM photos WHERE user_id = $1 AND type = 'image' AND (latitude != 0 OR longitude != 0)`,
      [userId]
    ),
    pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM address_list_items WHERE added_by = $1', [userId])
  ])
  return {
    voyages: Number(voyages.rows[0]?.c ?? 0),
    addresses: Number(addresses.rows[0]?.c ?? 0),
    geoPhotos: Number(geoPhotos.rows[0]?.c ?? 0),
    addressLists: Number(listItems.rows[0]?.c ?? 0)
  }
}

async function currentAwards(userId: number): Promise<Award[]> {
  const [counts, achievements] = await Promise.all([ownBadgeCounts(userId), getChallengeAchievements(userId)])
  return [
    ...computeBadgeCatalog(counts)
      .filter((b) => b.unlocked)
      .map((b) => ({
        key: `badge:${b.category}:${b.tier}`,
        kind: 'badge' as const,
        label: b.label,
        tier: b.tier,
        category: b.category
      })),
    ...achievements
      .filter((a) => a.unlocked)
      .map((a) => ({ key: `achievement:${a.key}`, kind: 'achievement' as const, label: a.label }))
  ]
}

// Enregistre les badges / succès obtenus ; notifie ceux qui sont nouveaux (sauf `notify: false`).
// Non bloquant : une erreur ne fait jamais échouer l'action qui l'a déclenché.
export async function checkNewAwards(userId: number | null, options: { notify?: boolean } = {}): Promise<void> {
  if (userId === null) return
  try {
    const awards = await currentAwards(userId)
    if (!awards.length) return
    const { rows } = await pool.query<{ award_key: string }>(
      `INSERT INTO user_awards (user_id, award_key)
       SELECT $1, k FROM unnest($2::text[]) AS k
       ON CONFLICT (user_id, award_key) DO NOTHING
       RETURNING award_key`,
      [userId, awards.map((a) => a.key)]
    )
    if (options.notify === false) return
    const newKeys = new Set(rows.map((r) => r.award_key))
    for (const award of awards.filter((a) => newKeys.has(a.key))) {
      const { rows: inserted } = await pool.query<{ id: number }>(
        `INSERT INTO notifications (recipient_id, actor_id, type, meta) VALUES ($1, NULL, 'award_unlocked', $2) RETURNING id`,
        [
          userId,
          JSON.stringify({
            kind: award.kind,
            label: award.label,
            ...(award.tier && { tier: award.tier }),
            ...(award.category && { category: award.category })
          })
        ]
      )
      pushNotificationInBackground(inserted[0]?.id)
    }
  } catch (error) {
    console.error('[Awards] ⚠️ Vérification des badges impossible:', error)
  }
}

// Premier démarrage : badges et succès déjà obtenus enregistrés sans notification (pas de rafale de
// notifications pour ce qui était déjà acquis). Une seule fois (clé `settings`).
export async function seedAwards(): Promise<void> {
  const key = 'awards_seeded_v1'
  const { rows: done } = await pool.query('SELECT 1 FROM settings WHERE key = $1', [key])
  if (done.length) return
  const { rows: users } = await pool.query<{ id: number }>('SELECT id FROM users')
  for (const user of users) await checkNewAwards(user.id, { notify: false })
  await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
  console.log(`[Awards] ✅ Badges existants enregistrés (${users.length} comptes)`)
}
