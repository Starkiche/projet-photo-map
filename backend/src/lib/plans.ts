// Offres Photo Map : gratuit / premium (5 €/mois, paiement pas encore branché — activé à la main
// depuis l'admin, cf. routes/users.ts adminSetPlan). Source unique des limites qui dépendent de
// l'offre ; le frontend les lit via GET /api/users/me/plan.
//
// Fin d'un premium au jour X (date de fin atteinte ou retrait par un admin) :
// - le compte repasse aux limites gratuites tout de suite ; les designs d'album « autres styles »
//   sont mis de côté (rétablis s'il redevient premium) ;
// - s'il dépasse le stockage gratuit : alertes sur le site pendant 15 jours, email à X, rappel à
//   X+7, puis à X+15 suppression de ses photos les plus récentes (albums les plus récents d'abord)
//   jusqu'à repasser sous le quota gratuit, et email récapitulatif.
import pool from '../db.js'
import { retireChallengePhotos } from './challengePhotos.js'
import { sendPlanEmail } from './email.js'
import { removePremiumDecoration } from './libraryLayout.js'
import { deleteR2Object, getUserPhotosUsageMb, PHOTO_STORED_MB_SQL } from './storage.js'
import { originalKeyOf } from './photoOriginal.js'
import { sourceKeysOf } from './photoSource.js'

export type PlanId = 'free' | 'premium'

export interface PlanLimits {
  storageMb: number
  featuredPhotos: number
  topAddresses: number
  photosPerAlbum: number
  videoMaxSeconds: number
  // Grand côté maximal des photos stockées (px).
  photoMaxSide: number
  // Designs d'album « autres styles » (polaroïd, carte postale…).
  premiumCardStyles: boolean
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { storageMb: 10 * 1024, featuredPhotos: 24, topAddresses: 6, photosPerAlbum: 300, videoMaxSeconds: 60, photoMaxSide: 1400, premiumCardStyles: false },
  premium: { storageMb: 50 * 1024, featuredPhotos: 48, topAddresses: 12, photosPerAlbum: 600, videoMaxSeconds: 180, photoMaxSide: 2560, premiumCardStyles: true }
}

export const PREMIUM_PRICE_EUR_PER_MONTH = 5
// Designs d'album réservés au premium (famille « autres styles », cf. albumCardStyles.ts).
export const PREMIUM_CARD_STYLES = ['polaroid', 'postcard', 'travelbook', 'magazine']
export const GRACE_DAYS = 15
const REMINDER_DAY = 7
const DAY_MS = 24 * 3600 * 1000

interface PlanRow {
  id: number
  username: string
  email: string | null
  first_name: string | null
  display_name: string | null
  plan: string
  premium_until: Date | null
  premium_ended_at: Date | null
  premium_reminder_sent_at: Date | null
  premium_cleanup_at: Date | null
  premium_since?: Date | null
  premium_cancel_at_period_end?: boolean
}

const PLAN_COLUMNS = `id, username, email, first_name, display_name, plan, premium_until, premium_ended_at,
  premium_reminder_sent_at, premium_cleanup_at, premium_since, premium_cancel_at_period_end`

const isActivePremium = (row: Pick<PlanRow, 'plan' | 'premium_until'>, now = new Date()) =>
  row.plan === 'premium' && (!row.premium_until || row.premium_until.getTime() > now.getTime())

export interface UserPlan {
  plan: PlanId
  isPremium: boolean
  limits: PlanLimits
  premiumUntil: string | null
  // Abonnement : début du premium en cours, résiliation demandée (premium jusqu'à premiumUntil puis
  // gratuit), prochain paiement (premiumUntil si l'abonnement continue ; null sans date de fin).
  premiumSince: string | null
  cancelAtPeriodEnd: boolean
  nextPaymentAt: string | null
  // Fin du premium (jour X) et suppression prévue (X + 15), tant que la période de grâce est en cours.
  endedAt: string | null
  deletionAt: string | null
}

const toPlan = (row: PlanRow): UserPlan => {
  const premium = isActivePremium(row)
  const graceRunning = !premium && !!row.premium_ended_at && !row.premium_cleanup_at
  return {
    plan: premium ? 'premium' : 'free',
    isPremium: premium,
    limits: PLAN_LIMITS[premium ? 'premium' : 'free'],
    premiumUntil: premium && row.premium_until ? row.premium_until.toISOString() : null,
    premiumSince: premium && row.premium_since ? row.premium_since.toISOString() : null,
    cancelAtPeriodEnd: premium && !!row.premium_cancel_at_period_end,
    nextPaymentAt: premium && row.premium_until && !row.premium_cancel_at_period_end ? row.premium_until.toISOString() : null,
    endedAt: graceRunning ? row.premium_ended_at!.toISOString() : null,
    deletionAt: graceRunning ? new Date(row.premium_ended_at!.getTime() + GRACE_DAYS * DAY_MS).toISOString() : null
  }
}

// Offre d'un utilisateur (null = visiteur : limites gratuites). Applique au passage une fin de
// premium échue (date de fin dépassée), sans attendre la tâche périodique.
export async function getUserPlan(userId: number | null): Promise<UserPlan> {
  if (userId === null) {
    return {
      plan: 'free',
      isPremium: false,
      limits: PLAN_LIMITS.free,
      premiumUntil: null,
      premiumSince: null,
      cancelAtPeriodEnd: false,
      nextPaymentAt: null,
      endedAt: null,
      deletionAt: null
    }
  }
  const { rows } = await pool.query<PlanRow>(`SELECT ${PLAN_COLUMNS} FROM users WHERE id = $1`, [userId])
  const row = rows[0]
  if (!row) return getUserPlan(null)
  if (row.plan === 'premium' && !isActivePremium(row)) {
    await endPremium(row, row.premium_until ?? new Date())
    return getUserPlan(userId)
  }
  return toPlan(row)
}

export const getPlanLimits = async (userId: number | null) => (await getUserPlan(userId)).limits

// Est premium (badge du profil, listes) : sans appliquer la fin de premium (lecture seule).
export async function premiumUserIds(userIds: number[]): Promise<Set<number>> {
  if (!userIds.length) return new Set()
  const { rows } = await pool.query<{ id: number }>(
    `SELECT id FROM users WHERE id = ANY($1::int[]) AND plan = 'premium' AND (premium_until IS NULL OR premium_until > NOW())`,
    [userIds]
  )
  return new Set(rows.map((r) => r.id))
}

// Import différé : sharedAlbums.ts dépend lui-même de ce fichier (limite d'éléments par album).
const notify: typeof import('./sharedAlbums.js').notify = async (args) => (await import('./sharedAlbums.js')).notify(args)

const greet = (row: PlanRow) => row.first_name || row.display_name || row.username
const frDate = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
const gb = (mb: number) => (mb / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })

// ── Activation / fin ──

// Passe un compte en premium (admin, et plus tard le paiement). `until` null = sans date de fin.
// Annule une période de grâce en cours et rétablit les designs mis de côté.
export async function grantPremium(userId: number, until: Date | null): Promise<void> {
  await pool.query(
    // Début gardé si le compte était déjà premium (prolongation), sinon aujourd'hui.
    `UPDATE users SET premium_since = CASE
         WHEN plan = 'premium' AND (premium_until IS NULL OR premium_until > NOW()) THEN COALESCE(premium_since, NOW())
         ELSE NOW() END,
       plan = 'premium', premium_until = $2, premium_ended_at = NULL,
       premium_reminder_sent_at = NULL, premium_cleanup_at = NULL, premium_cancel_at_period_end = FALSE
     WHERE id = $1`,
    [userId, until]
  )
  await pool.query(
    `UPDATE voyages SET card_style = premium_card_style, premium_card_style = NULL
      WHERE user_id = $1 AND premium_card_style IS NOT NULL`,
    [userId]
  )
}

// Résiliation par l'utilisateur : le premium reste actif jusqu'à sa date de fin, sans renouvellement
// (la fin elle-même passe ensuite par endPremium). Impossible sans date de fin (premium offert).
export async function setPremiumCancelAtPeriodEnd(userId: number, cancel: boolean): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE users SET premium_cancel_at_period_end = $2
      WHERE id = $1 AND plan = 'premium' AND premium_until IS NOT NULL AND premium_until > NOW()`,
    [userId, cancel]
  )
  return (rowCount ?? 0) > 0
}

// Vitrine du profil au-delà de la limite de l'offre (limite abaissée de 50 / 100 à 24 / 48, fin d'un
// premium) : les photos en trop sont retirées de la vitrine — elles restent dans leurs albums —, en
// gardant les premières dans l'ordre d'affichage du profil ("featuredOrder", puis id). Sans
// `userId` : tous les comptes (au démarrage du serveur). Renvoie le nombre de photos retirées.
export async function trimFeaturedPhotos(userId?: number): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE photos p SET "isDisplayedOnHomePage" = FALSE
       FROM (
         SELECT ph.id,
                ROW_NUMBER() OVER (PARTITION BY ph.user_id ORDER BY ph."featuredOrder" ASC, ph.id ASC) AS rank,
                CASE WHEN u.plan = 'premium' AND (u.premium_until IS NULL OR u.premium_until > NOW())
                     THEN $1::int ELSE $2::int END AS max_featured
           FROM photos ph JOIN users u ON u.id = ph.user_id
          WHERE ph."isDisplayedOnHomePage" = TRUE AND ($3::int IS NULL OR ph.user_id = $3)
       ) ranked
      WHERE p.id = ranked.id AND ranked.rank > ranked.max_featured`,
    [PLAN_LIMITS.premium.featuredPhotos, PLAN_LIMITS.free.featuredPhotos, userId ?? null]
  )
  return rowCount ?? 0
}

// Fin du premium au jour `endedAt` : limites gratuites, designs premium mis de côté, période de
// grâce de 15 jours si le stockage dépasse le gratuit (email + notification). Vitrine ramenée à la
// limite gratuite.
export async function endPremium(row: PlanRow, endedAt: Date): Promise<void> {
  await pool.query(
    `UPDATE users SET plan = 'free', premium_until = NULL, premium_ended_at = $2,
       premium_reminder_sent_at = NULL, premium_cleanup_at = NULL, premium_since = NULL,
       premium_cancel_at_period_end = FALSE
     WHERE id = $1`,
    [row.id, endedAt]
  )
  await pool.query(
    `UPDATE voyages SET premium_card_style = card_style, card_style = NULL
      WHERE user_id = $1 AND card_style = ANY($2::text[])`,
    [row.id, PREMIUM_CARD_STYLES]
  )
  await trimFeaturedPhotos(row.id)
  // Déco de la bibliothèque (plantes, longues-vues, cadres) : supprimée, pas seulement masquée.
  await removePremiumDecoration(row.id)
  const usedMb = await getUserPhotosUsageMb(row.id)
  const overMb = usedMb - PLAN_LIMITS.free.storageMb
  const deletionAt = new Date(endedAt.getTime() + GRACE_DAYS * DAY_MS)
  if (overMb <= 0) {
    // Rien à supprimer : pas de période de grâce.
    await pool.query('UPDATE users SET premium_cleanup_at = NOW() WHERE id = $1', [row.id])
  }
  await notify({ recipientId: row.id, actorId: null, type: 'premium_ended', meta: overMb > 0 ? { deletionAt: deletionAt.toISOString(), overMb } : {} })
  if (row.email) {
    await sendPlanEmail(row.email, {
      subject: 'Votre offre Premium Photo Map est terminée',
      greeting: greet(row),
      paragraphs:
        overMb > 0
          ? [
              `Votre offre Premium a pris fin le ${frDate(endedAt)}. Votre compte est revenu à l'offre gratuite, limitée à ${gb(PLAN_LIMITS.free.storageMb)} Go de stockage.`,
              `Vous utilisez actuellement ${gb(usedMb)} Go. Sans nouvelle offre Premium d'ici le <strong>${frDate(deletionAt)}</strong>, vos photos les plus récentes seront supprimées (en commençant par vos derniers albums) jusqu'à repasser sous ${gb(PLAN_LIMITS.free.storageMb)} Go.`,
              'Vous pouvez dès maintenant télécharger vos albums ou supprimer des photos pour garder celles de votre choix.'
            ]
          : [
              `Votre offre Premium a pris fin le ${frDate(endedAt)}. Votre compte est revenu à l'offre gratuite : vos photos sont conservées, et les avantages Premium ne sont plus actifs.`
            ],
      cta: { label: 'Voir mon offre', path: '/premium' },
      kind: 'premium_ended'
    }).catch((e) => console.error('[Plans] ⚠️ Email de fin de premium:', e))
  }
}

// ── Tâche périodique (démarrage du serveur + toutes les heures) ──

export async function runPremiumLifecycle(now = new Date()): Promise<void> {
  try {
    // 1. Premiums arrivés à échéance.
    const { rows: expired } = await pool.query<PlanRow>(
      `SELECT ${PLAN_COLUMNS} FROM users WHERE plan = 'premium' AND premium_until IS NOT NULL AND premium_until <= $1`,
      [now]
    )
    for (const row of expired) await endPremium(row, row.premium_until!)

    // 2. Périodes de grâce en cours : rappel à X+7, suppression à X+15.
    const { rows: grace } = await pool.query<PlanRow>(
      `SELECT ${PLAN_COLUMNS} FROM users WHERE plan = 'free' AND premium_ended_at IS NOT NULL AND premium_cleanup_at IS NULL`
    )
    for (const row of grace) {
      const elapsed = now.getTime() - row.premium_ended_at!.getTime()
      const deletionAt = new Date(row.premium_ended_at!.getTime() + GRACE_DAYS * DAY_MS)
      const usedMb = await getUserPhotosUsageMb(row.id)
      if (usedMb <= PLAN_LIMITS.free.storageMb) {
        // Repassé sous le quota gratuit de lui-même : plus rien à supprimer.
        await pool.query('UPDATE users SET premium_cleanup_at = NOW() WHERE id = $1', [row.id])
        continue
      }
      if (elapsed >= GRACE_DAYS * DAY_MS) {
        const deleted = await deleteOverQuotaPhotos(row.id)
        await pool.query('UPDATE users SET premium_cleanup_at = NOW() WHERE id = $1', [row.id])
        await notify({ recipientId: row.id, actorId: null, type: 'premium_cleanup', meta: { deletedCount: deleted.count } })
        if (row.email) {
          await sendPlanEmail(row.email, {
            subject: 'Des photos ont été supprimées de votre compte Photo Map',
            greeting: greet(row),
            paragraphs: [
              `Votre offre Premium étant terminée depuis le ${frDate(row.premium_ended_at!)}, ${deleted.count} photo${deleted.count > 1 ? 's ont été supprimées' : ' a été supprimée'} de vos albums les plus récents pour repasser sous la limite gratuite de ${gb(PLAN_LIMITS.free.storageMb)} Go.`,
              deleted.albums.length ? `Albums concernés : ${deleted.albums.join(', ')}.` : '',
              'Vos autres photos sont conservées. Vous pouvez repasser en Premium à tout moment pour profiter de 50 Go de stockage.'
            ].filter(Boolean),
            cta: { label: 'Voir mon offre', path: '/premium' },
            kind: 'premium_cleanup'
          }).catch((e) => console.error('[Plans] ⚠️ Email de suppression:', e))
        }
      } else if (elapsed >= REMINDER_DAY * DAY_MS && !row.premium_reminder_sent_at) {
        await pool.query('UPDATE users SET premium_reminder_sent_at = NOW() WHERE id = $1', [row.id])
        await notify({ recipientId: row.id, actorId: null, type: 'premium_reminder', meta: { deletionAt: deletionAt.toISOString() } })
        if (row.email) {
          await sendPlanEmail(row.email, {
            subject: 'Rappel : des photos seront supprimées dans 8 jours',
            greeting: greet(row),
            paragraphs: [
              `Votre offre Premium est terminée et votre compte dépasse la limite gratuite de ${gb(PLAN_LIMITS.free.storageMb)} Go (${gb(usedMb)} Go utilisés).`,
              `Le <strong>${frDate(deletionAt)}</strong>, vos photos les plus récentes seront supprimées (en commençant par vos derniers albums) jusqu'à repasser sous la limite.`,
              'Pour l\'éviter : repassez en Premium, ou téléchargez vos albums et supprimez les photos de votre choix.'
            ],
            cta: { label: 'Voir mon offre', path: '/premium' },
            kind: 'premium_reminder'
          }).catch((e) => console.error('[Plans] ⚠️ Email de rappel:', e))
        }
      }
    }
  } catch (error) {
    console.error('[Plans] ⚠️ Suivi des offres premium:', error)
  }
}

// Supprime les photos d'un utilisateur, de ses albums les plus récents (et dans un album, des plus
// récentes) jusqu'à repasser sous le quota gratuit. Les albums eux-mêmes sont conservés.
async function deleteOverQuotaPhotos(userId: number): Promise<{ count: number; albums: string[] }> {
  let usedMb = await getUserPhotosUsageMb(userId)
  const quotaMb = PLAN_LIMITS.free.storageMb
  const { rows } = await pool.query<{
    id: number
    stored_mb: number
    publicId: string | null
    videoKey: string | null
    originalPhoto: string | null
    source_key: string | null
    edited_key: string | null
    grid_thumb_key: string | null
    row_thumb_key: string | null
    voyage_folder: string
    title: string
    isMain: boolean
    url: string
  }>(
    `SELECT p.id, ${PHOTO_STORED_MB_SQL} AS stored_mb, p."publicId", p."videoKey", p."originalPhoto", p.source_key, p.edited_key, p.grid_thumb_key, p.row_thumb_key, p.voyage_folder, v.title, p."isMain", p.url
       FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
      WHERE p.user_id = $1
      ORDER BY v.created_at DESC, p.id DESC`,
    [userId]
  )
  const toDelete: typeof rows = []
  for (const r of rows) {
    if (usedMb <= quotaMb) break
    toDelete.push(r)
    usedMb -= Number(r.stored_mb) || 0
  }
  if (!toDelete.length) return { count: 0, albums: [] }

  await retireChallengePhotos({ photoIds: toDelete.map((r) => r.id) })
  await pool.query('DELETE FROM photos WHERE id = ANY($1::int[])', [toDelete.map((r) => r.id)])
  for (const r of toDelete) {
    for (const key of [r.publicId, r.videoKey, originalKeyOf(r.originalPhoto), ...sourceKeysOf(r)]) {
      if (key) await deleteR2Object(key).catch((e) => console.error('[Plans] ⚠️ Suppression R2 impossible:', key, e))
    }
  }
  // Couvertures parties avec les photos : la première photo restante de l'album la remplace.
  const folders = [...new Set(toDelete.map((r) => r.voyage_folder))]
  for (const folder of folders) {
    await pool.query(
      `UPDATE voyages v SET picture = COALESCE((SELECT p.url FROM photos p WHERE p.voyage_folder = v.folder
          ORDER BY p."isMain" DESC, p."displayOrder" ASC, p.id ASC LIMIT 1), '')
        WHERE v.folder = $1 AND (v.picture = '' OR NOT EXISTS (SELECT 1 FROM photos p WHERE p.voyage_folder = v.folder AND p.url = v.picture))`,
      [folder]
    )
  }
  return { count: toDelete.length, albums: [...new Set(toDelete.map((r) => r.title))] }
}
