// Défi quotidien (cf. V2_SPEC.md, « Défi » quotidien) : 5 photos géolocalisées d'albums publics
// tirées chaque jour (heure de Paris), les mêmes pour tout le monde. Chaque round a 3 étapes —
// continent (100 pts), pays (300, ou 100 si pays limitrophe), lieu précis (600 − 2 pts/km, 600 sous
// 1 km). La bonne réponse de chaque étape est révélée juste après la réponse du joueur.
//
// Anti-triche : la photo est servie par une route neutre (son URL de stockage contient le nom de
// dossier de l'album, qui révèle souvent le lieu) ; ni coordonnées, ni pays, ni continent, ni titre
// ne partent vers le navigateur avant la réponse ; tous les points sont calculés ici.
import type { Response } from 'express'
import type { PoolClient } from 'pg'
import pool from '../db.js'
import { checkNewAwards } from '../lib/awards.js'
import { deleteR2Object } from '../lib/storage.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import {
  notifyChallengePhotoOwners,
  parisDate,
  purgeExpiredChallengePhotos,
  snapshotChallengePhoto
} from '../lib/challengePhotos.js'
import {
  CONTINENT_NAMES,
  getCountry,
  haversineKm,
  resolveCountryId,
  isContinentCode,
  placeAt,
  type ContinentCode
} from '../lib/challengeGeo.js'

export const CHALLENGE_ROUNDS = 5
// Lieu exact : 600 points à moins de 1 km, puis de moins en moins vite en s'éloignant (décroissance
// exponentielle, distance « caractéristique » placeDecayKm) : ~525 à 100 km, ~400 à 300 km, ~160 à 1000 km.
const POINTS = { continent: 100, country: 300, neighborCountry: 100, place: 600, placeDecayKm: 750, exactKm: 1 }

// ─── Dates (heure de Paris, parisDate dans lib/challengePhotos.ts) ──────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// Jouable : aujourd'hui ou un jour passé du mois en cours.
const isPlayableDate = (date: string) => {
  if (!DATE_RE.test(date) || isNaN(new Date(`${date}T00:00:00Z`).getTime())) return false
  const today = parisDate()
  return date <= today && date.slice(0, 7) === today.slice(0, 7)
}

// ─── Tirage ─────────────────────────────────────────────────────────────────────────────────
interface CandidateRow {
  id: number
  root_id: number
  public_id: string | null
  image_url: string
  latitude: number
  longitude: number
  user_id: number | null
  featured: boolean
  likes: string
}

interface DrawnPhoto {
  photoId: number
  rootId: number
  publicId: string | null
  ownerId: number | null
  imageUrl: string
  latitude: number
  longitude: number
  countryCode: string
  continent: ContinentCode
}

// Une photo par album (la plus mise en avant : vitrine, puis likes), d'albums publics, jamais déjà
// tirée un autre jour (ni une copie d'une photo déjà tirée, cf. photos.copied_from), d'auteurs qui
// n'ont pas désactivé le défi pour leurs photos. Puis tirage pondéré (vitrine et likes favorisés), en évitant deux photos du
// même utilisateur ou du même pays ; contraintes relâchées s'il n'y a pas assez de photos.
const drawPhotos = async (): Promise<DrawnPhoto[]> => {
  const { rows } = await pool.query<CandidateRow>(
    `SELECT DISTINCT ON (p.voyage_folder)
            p.id, COALESCE(p.copied_from, p.id) AS root_id, p."publicId" AS public_id,
            COALESCE(NULLIF(p.url, ''), p."full") AS image_url, p.latitude, p.longitude, p.user_id,
            p."isDisplayedOnHomePage" AS featured, COALESCE(l.cnt, 0) AS likes
       FROM photos p
       JOIN voyages v ON v.folder = p.voyage_folder
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN (SELECT target_id, COUNT(*) AS cnt FROM likes WHERE target_type = 'photo' GROUP BY target_id) l
              ON l.target_id = p.id
      WHERE v.visibility = 'public' AND p.visibility = 'public'
        AND p.type = 'image'
        AND p.latitude <> 0 AND p.longitude <> 0
        AND p.latitude <> 'NaN' AND p.longitude <> 'NaN'
        AND p.latitude BETWEEN -90 AND 90 AND p.longitude BETWEEN -180 AND 180
        AND COALESCE(NULLIF(p.url, ''), p."full") <> ''
        AND NOT COALESCE(u.challenge_opt_out, FALSE)
        AND COALESCE(p.copied_from, p.id) NOT IN (
              SELECT source_root_id FROM daily_challenge_photos WHERE source_root_id IS NOT NULL
              UNION SELECT photo_id FROM daily_challenge_photos WHERE photo_id IS NOT NULL)
      ORDER BY p.voyage_folder, p."isDisplayedOnHomePage" DESC, COALESCE(l.cnt, 0) DESC, random()`
  )
  const weighted = rows
    .map((row) => {
      const place = placeAt(row.latitude, row.longitude)
      const weight = 1 + (row.featured ? 2 : 0) + Math.min(Number(row.likes), 5) * 0.3
      return { row, place, score: Math.random() * weight }
    })
    .filter((c) => c.place?.continent)
    .sort((a, b) => b.score - a.score)

  const picked: typeof weighted = []
  const passes: { distinctUser: boolean; distinctCountry: boolean }[] = [
    { distinctUser: true, distinctCountry: true },
    { distinctUser: false, distinctCountry: true },
    { distinctUser: false, distinctCountry: false }
  ]
  for (const pass of passes) {
    for (const candidate of weighted) {
      if (picked.length >= CHALLENGE_ROUNDS) break
      if (picked.includes(candidate)) continue
      // Une photo et sa copie dans un autre album : jamais le même jour.
      if (picked.some((p) => p.row.root_id === candidate.row.root_id)) continue
      if (pass.distinctUser && picked.some((p) => p.row.user_id === candidate.row.user_id)) continue
      if (pass.distinctCountry && picked.some((p) => p.place!.country.id === candidate.place!.country.id)) continue
      picked.push(candidate)
    }
  }
  return picked.map(({ row, place }) => ({
    photoId: row.id,
    rootId: row.root_id,
    publicId: row.public_id,
    ownerId: row.user_id,
    imageUrl: row.image_url,
    latitude: row.latitude,
    longitude: row.longitude,
    countryCode: place!.country.id,
    continent: place!.continent as ContinentCode
  }))
}

interface ChallengeRow {
  challenge_date: string
  disabled: boolean
  disabled_message: string | null
}

// Défi du jour demandé : tiré à la première demande (pas besoin de tâche planifiée à minuit). Deux
// demandes simultanées : une seule insère (ON CONFLICT), l'autre relit le défi créé. Un jour
// désactivé par un admin avant tout tirage puis réactivé n'a pas encore de photos : tirées alors.
// Pas assez de photos jouables : pas de défi ce jour-là (null).
const ensureChallenge = async (date: string): Promise<ChallengeRow | null> => {
  const read = async () =>
    (
      await pool.query<ChallengeRow & { photos: string }>(
        `SELECT c.challenge_date::text AS challenge_date, c.disabled, c.disabled_message,
                (SELECT COUNT(*) FROM daily_challenge_photos p WHERE p.challenge_date = c.challenge_date) AS photos
           FROM daily_challenges c WHERE c.challenge_date = $1`,
        [date]
      )
    ).rows[0] ?? null
  const existing = await read()
  if (existing && (existing.disabled || Number(existing.photos) > 0)) return existing
  // Nouveau jour : on efface d'abord les photos retirées par leurs auteurs la veille ou avant.
  await purgeExpiredChallengePhotos()

  const photos = await drawPhotos()
  if (photos.length < CHALLENGE_ROUNDS) return existing?.disabled ? existing : null

  // Copie de chaque image dans le dossier du défi (avant la transaction ; effacées si une autre
  // requête a fait le tirage entre-temps).
  const snapshots = await Promise.all(photos.map((photo, index) => snapshotChallengePhoto(photo.publicId, date, index + 1)))
  let inserted = false

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('INSERT INTO daily_challenges (challenge_date) VALUES ($1) ON CONFLICT DO NOTHING', [date])
    // Verrou sur le jour : une seule requête insère les photos, les autres trouvent le tirage fait.
    await client.query('SELECT 1 FROM daily_challenges WHERE challenge_date = $1 FOR UPDATE', [date])
    const { rows } = await client.query<{ count: string }>(
      'SELECT COUNT(*) FROM daily_challenge_photos WHERE challenge_date = $1',
      [date]
    )
    if (Number(rows[0]?.count ?? 0) === 0) {
      for (const [index, photo] of photos.entries()) {
        const snapshot = snapshots[index]
        await client.query(
          `INSERT INTO daily_challenge_photos
             (challenge_date, round, photo_id, image_url, latitude, longitude, country_code, continent,
              snapshot_key, owner_id, source_root_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [date, index + 1, photo.photoId, snapshot?.url ?? photo.imageUrl, photo.latitude, photo.longitude,
           photo.countryCode, photo.continent, snapshot?.key ?? null, photo.ownerId, photo.rootId]
        )
      }
      inserted = true
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  if (inserted) {
    // Seulement pour le défi du jour (pas pour un jour passé tiré en retard).
    if (date === parisDate()) await notifyChallengePhotoOwners(photos)
  } else {
    await Promise.all(snapshots.map((s) => (s ? deleteR2Object(s.key).catch(() => undefined) : undefined)))
  }
  return read()
}

// ─── Réponses et révélations ────────────────────────────────────────────────────────────────
export interface RoundRow {
  round: number
  latitude: number
  longitude: number
  country_code: string
  continent: ContinentCode
}

interface AttemptRow {
  id: number
  current_round: number
  current_step: number
  total_score: number
  completed_at: string | null
}

interface AnswerRow {
  round: number
  step: number
  continent: string | null
  country_code: string | null
  latitude: number | null
  longitude: number | null
  distance_km: number | null
  points: number
}

const countryInfo = (id: string | null) => {
  if (!id) return null
  const country = getCountry(id)
  return { id: resolveCountryId(id), name: country?.name ?? id }
}

// Bonne réponse d'une étape, révélée seulement une fois l'étape jouée.
const revealFor = (round: RoundRow, step: number) => {
  if (step === 1) return { continent: round.continent, continentName: CONTINENT_NAMES[round.continent] }
  if (step === 2) return { country: countryInfo(round.country_code) }
  return { latitude: round.latitude, longitude: round.longitude }
}

const answerView = (answer: AnswerRow) => ({
  step: answer.step,
  points: answer.points,
  ...(answer.step === 1 && {
    answer: { continent: answer.continent, continentName: answer.continent ? CONTINENT_NAMES[answer.continent as ContinentCode] : null }
  }),
  ...(answer.step === 2 && { answer: { country: countryInfo(answer.country_code) } }),
  ...(answer.step === 3 && {
    answer: { latitude: answer.latitude, longitude: answer.longitude },
    distanceKm: answer.distance_km
  })
})

export const placePoints = (km: number) => (km < POINTS.exactKm ? POINTS.place : Math.round(POINTS.place * Math.exp(-km / POINTS.placeDecayKm)))

type StepInput = { continent?: unknown; countryCode?: unknown; latitude?: unknown; longitude?: unknown }

// Points d'une étape (réponse validée), ou erreur si la réponse est mal formée.
export const scoreStep = (
  round: RoundRow,
  step: number,
  input: StepInput
): { ok: true; points: number; stored: Partial<AnswerRow> } | { ok: false; error: string } => {
  if (step === 1) {
    if (!isContinentCode(input.continent)) return { ok: false, error: 'Continent invalide' }
    return { ok: true, points: input.continent === round.continent ? POINTS.continent : 0, stored: { continent: input.continent } }
  }
  if (step === 2) {
    const code = typeof input.countryCode === 'string' ? input.countryCode : ''
    if (!getCountry(code)) return { ok: false, error: 'Pays invalide' }
    const correct = getCountry(round.country_code)
    const correctId = resolveCountryId(round.country_code)
    const points = code === correctId ? POINTS.country : correct?.neighbors.includes(code) ? POINTS.neighborCountry : 0
    return { ok: true, points, stored: { country_code: code } }
  }
  const lat = Number(input.latitude)
  const lng = Number(input.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return { ok: false, error: 'Position invalide' }
  }
  const km = haversineKm(lat, lng, round.latitude, round.longitude)
  return { ok: true, points: placePoints(km), stored: { latitude: lat, longitude: lng, distance_km: Math.round(km * 10) / 10 } }
}

const loadRounds = async (db: PoolClient | typeof pool, date: string) =>
  (
    await db.query<RoundRow>(
      'SELECT round, latitude, longitude, country_code, continent FROM daily_challenge_photos WHERE challenge_date = $1 ORDER BY round',
      [date]
    )
  ).rows

// État de la partie d'un utilisateur : position, score, et pour chaque round les étapes déjà jouées
// (réponse, points, bonne réponse). Rien n'est révélé sur les étapes non jouées.
const buildState = async (date: string, userId: number) => {
  const rounds = await loadRounds(pool, date)
  const { rows: attempts } = await pool.query<AttemptRow>(
    'SELECT id, current_round, current_step, total_score, completed_at FROM challenge_attempts WHERE user_id = $1 AND challenge_date = $2',
    [userId, date]
  )
  const attempt = attempts[0]
  const answers = attempt
    ? (
        await pool.query<AnswerRow>(
          `SELECT round, step, continent, country_code, latitude, longitude, distance_km, points
             FROM challenge_answers WHERE attempt_id = $1 ORDER BY round, step`,
          [attempt.id]
        )
      ).rows
    : []
  return {
    date,
    roundsCount: rounds.length,
    attempt: attempt
      ? {
          currentRound: attempt.current_round,
          currentStep: attempt.current_step,
          totalScore: attempt.total_score,
          completed: !!attempt.completed_at
        }
      : null,
    rounds: rounds.map((round) => ({
      round: round.round,
      photoUrl: `/challenges/${date}/rounds/${round.round}/photo`,
      steps: answers
        .filter((a) => a.round === round.round)
        .map((a) => ({ ...answerView(a), correct: revealFor(round, a.step) }))
    }))
  }
}

// ─── Résultats ──────────────────────────────────────────────────────────────────────────────
interface PlayerRow {
  attempt_id: number
  user_id: number
  total_score: number
  username: string
  display_name: string | null
  avatar_url: string | null
  followed: boolean
}

// Classement "compétition" : ex æquo au même rang, le suivant saute (1, 2, 2, 4).
const withRanks = <T extends { score: number }>(rows: T[]) => {
  let previousScore: number | null = null
  let previousRank = 0
  return rows.map((row, index) => {
    const rank = row.score === previousScore ? previousRank : index + 1
    previousScore = row.score
    previousRank = rank
    return { ...row, rank }
  })
}

const DISTRIBUTION_STEP = 500

// ─── Routes ─────────────────────────────────────────────────────────────────────────────────
// Image servie à la place d'une photo retirée du défi par son auteur.
const REMOVED_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
<rect width="800" height="600" fill="#3a3f3a"/>
<g fill="none" stroke="#c9cfc9" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" transform="translate(340 190)">
<rect x="0" y="10" width="120" height="90" rx="12"/><circle cx="38" cy="42" r="12"/><path d="M8 92 L48 60 L74 80 L92 66 L114 86"/><path d="M-10 0 L130 110"/>
</g>
<text x="400" y="370" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff">Photo retirée par son auteur</text>
<text x="400" y="415" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="22" fill="#c9cfc9">Les réponses et les points restent inchangés.</text>
</svg>`

export const challengesRoutes = {
  // Calendrier du mois en cours : pour chaque jour, joué (score), jouable, à venir ou désactivé.
  // Mes photos dans le défi du jour (encore affichées) : les modales de suppression d'une photo / d'un
  // album préviennent qu'elle restera dans le défi jusqu'à minuit (cf. lib/challengePhotos.ts).
  myTodayPhotos: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (userId === null) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number; voyage_folder: string }>(
        `SELECT p.id, p.voyage_folder FROM daily_challenge_photos d
           JOIN photos p ON p.id = d.photo_id
          WHERE d.challenge_date = $1::date AND d.owner_id = $2 AND NOT d.removed`,
        [parisDate(), userId]
      )
      res.json({ photoDbIds: rows.map((r) => r.id), folders: [...new Set(rows.map((r) => r.voyage_folder))] })
    } catch {
      res.status(500).json({ error: 'Failed to load challenge photos' })
    }
  },

  month: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const today = parisDate()
    const [year, month] = today.split('-').map(Number) as [number, number]
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const monthPrefix = today.slice(0, 7)
    const { rows: challenges } = await pool.query<ChallengeRow>(
      `SELECT challenge_date::text AS challenge_date, disabled, disabled_message FROM daily_challenges
        WHERE to_char(challenge_date, 'YYYY-MM') = $1`,
      [monthPrefix]
    )
    const { rows: attempts } = await pool.query<{ challenge_date: string; total_score: number; completed_at: string | null }>(
      `SELECT challenge_date::text AS challenge_date, total_score, completed_at FROM challenge_attempts
        WHERE user_id = $1 AND to_char(challenge_date, 'YYYY-MM') = $2`,
      [userId, monthPrefix]
    )
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const date = `${monthPrefix}-${String(i + 1).padStart(2, '0')}`
      const challenge = challenges.find((c) => c.challenge_date === date)
      const attempt = attempts.find((a) => a.challenge_date === date)
      let status: 'played' | 'in_progress' | 'playable' | 'future' | 'disabled' = 'playable'
      if (date > today) status = 'future'
      else if (challenge?.disabled) status = 'disabled'
      else if (attempt?.completed_at) status = 'played'
      else if (attempt) status = 'in_progress'
      return { date, status, score: attempt?.completed_at ? attempt.total_score : null }
    })
    res.json({ month: monthPrefix, today, days })
  },

  // État du défi d'un jour pour l'utilisateur (le défi est tiré s'il ne l'est pas encore).
  get: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const date = String(req.params.date)
    if (!isPlayableDate(date)) {
      res.status(404).json({ error: "Ce défi n'est pas disponible", reason: 'not_playable' })
      return
    }
    try {
      const challenge = await ensureChallenge(date)
      if (!challenge) {
        res.status(404).json({ error: "Pas de défi ce jour-là, faute de photos jouables", reason: 'no_challenge' })
        return
      }
      if (challenge.disabled) {
        res.json({ date, disabled: true, message: challenge.disabled_message })
        return
      }
      res.json({ disabled: false, ...(await buildState(date, userId)) })
    } catch (error) {
      res.status(500).json({ error: 'Impossible de charger le défi', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Réponse à l'étape courante : points calculés ici, bonne réponse révélée, partie avancée.
  answer: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const date = String(req.params.date)
    const round = Number(req.body?.round)
    const step = Number(req.body?.step)
    if (!isPlayableDate(date)) {
      res.status(404).json({ error: "Ce défi n'est pas disponible", reason: 'not_playable' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows: challengeRows } = await client.query<{ disabled: boolean }>(
        'SELECT disabled FROM daily_challenges WHERE challenge_date = $1',
        [date]
      )
      if (!challengeRows[0] || challengeRows[0].disabled) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: "Ce défi n'est pas disponible", reason: 'not_playable' })
        return
      }
      const rounds = await loadRounds(client, date)
      await client.query('INSERT INTO challenge_attempts (user_id, challenge_date) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
        userId,
        date
      ])
      // Verrou sur la tentative : deux réponses envoyées en même temps ne peuvent pas compter deux fois.
      const { rows: attemptRows } = await client.query<AttemptRow>(
        `SELECT id, current_round, current_step, total_score, completed_at FROM challenge_attempts
          WHERE user_id = $1 AND challenge_date = $2 FOR UPDATE`,
        [userId, date]
      )
      const attempt = attemptRows[0]!
      if (attempt.completed_at) {
        await client.query('ROLLBACK')
        res.status(409).json({ error: 'Défi déjà terminé', reason: 'already_completed' })
        return
      }
      if (round !== attempt.current_round || step !== attempt.current_step) {
        await client.query('ROLLBACK')
        res.status(409).json({ error: "Ce n'est pas l'étape en cours", reason: 'wrong_step' })
        return
      }
      const roundRow = rounds.find((r) => r.round === round)
      if (!roundRow) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Round introuvable' })
        return
      }
      const result = scoreStep(roundRow, step, req.body ?? {})
      if (!result.ok) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: result.error })
        return
      }
      await client.query(
        `INSERT INTO challenge_answers (attempt_id, round, step, continent, country_code, latitude, longitude, distance_km, points)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          attempt.id,
          round,
          step,
          result.stored.continent ?? null,
          result.stored.country_code ?? null,
          result.stored.latitude ?? null,
          result.stored.longitude ?? null,
          result.stored.distance_km ?? null,
          result.points
        ]
      )
      const isLastStep = step === 3
      const isLastRound = round === rounds.length
      const completed = isLastStep && isLastRound
      const next = completed ? null : isLastStep ? { round: round + 1, step: 1 } : { round, step: step + 1 }
      const totalScore = attempt.total_score + result.points
      await client.query(
        `UPDATE challenge_attempts SET total_score = $1, current_round = $2, current_step = $3,
                completed_at = CASE WHEN $4::boolean THEN NOW() ELSE NULL END
          WHERE id = $5`,
        [totalScore, next?.round ?? round, next?.step ?? step, completed, attempt.id]
      )
      // Succès du Défi (score parfait, série, moins de 1 km) : notifié, sans bloquer la réponse
      if (step === 3) void checkNewAwards(userId)
      await client.query('COMMIT')
      res.json({
        points: result.points,
        totalScore,
        ...(step === 3 && { distanceKm: result.stored.distance_km }),
        correct: revealFor(roundRow, step),
        next,
        completed
      })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      res.status(500).json({ error: "Impossible d'enregistrer la réponse", details: error instanceof Error ? error.message : 'Unknown error' })
    } finally {
      client.release()
    }
  },

  // Résultats d'un jour, visibles seulement une fois sa propre partie terminée : classement (avec
  // "abonnement" pour le filtre), répartition des scores, et pour chaque photo la bonne réponse et
  // les lieux proposés par les joueurs.
  results: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const date = String(req.params.date)
    if (!isPlayableDate(date)) {
      res.status(404).json({ error: "Ce défi n'est pas disponible", reason: 'not_playable' })
      return
    }
    try {
      const { rows: mine } = await pool.query<{ completed_at: string | null }>(
        'SELECT completed_at FROM challenge_attempts WHERE user_id = $1 AND challenge_date = $2',
        [userId, date]
      )
      if (!mine[0]?.completed_at) {
        res.status(403).json({ error: 'Terminez le défi pour voir les résultats', reason: 'not_completed' })
        return
      }
      const { rows: players } = await pool.query<PlayerRow>(
        `SELECT a.id AS attempt_id, a.user_id, a.total_score, u.username, u.display_name, u.avatar_url,
                EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $2 AND f.followed_id = a.user_id) AS followed
           FROM challenge_attempts a JOIN users u ON u.id = a.user_id
          WHERE a.challenge_date = $1 AND a.completed_at IS NOT NULL
          ORDER BY a.total_score DESC, a.completed_at ASC`,
        [date, userId]
      )
      const leaderboard = withRanks(
        players.map((p) => ({
          userId: p.user_id,
          username: p.username,
          displayName: p.display_name ?? undefined,
          avatarUrl: p.avatar_url ?? undefined,
          score: p.total_score,
          isMe: p.user_id === userId,
          followed: p.followed
        }))
      )
      const rounds = await loadRounds(pool, date)
      const { rows: guesses } = await pool.query<{
        round: number
        latitude: number
        longitude: number
        distance_km: number
        points: number
        user_id: number
      }>(
        `SELECT a.round, a.latitude, a.longitude, a.distance_km, a.points, t.user_id
           FROM challenge_answers a JOIN challenge_attempts t ON t.id = a.attempt_id
          WHERE t.challenge_date = $1 AND t.completed_at IS NOT NULL AND a.step = 3`,
        [date]
      )
      const playerById = new Map(leaderboard.map((p) => [p.userId, p]))
      const maxScore = rounds.length * 1000
      const buckets = Math.ceil(maxScore / DISTRIBUTION_STEP)
      const distribution = Array.from({ length: buckets }, (_, i) => ({
        from: i * DISTRIBUTION_STEP,
        to: Math.min(maxScore, (i + 1) * DISTRIBUTION_STEP),
        count: 0
      }))
      for (const p of leaderboard) {
        const index = Math.min(buckets - 1, Math.floor(p.score / DISTRIBUTION_STEP))
        distribution[index]!.count++
      }
      const me = leaderboard.find((p) => p.isMe)
      res.json({
        date,
        maxScore,
        myScore: me?.score ?? 0,
        myRank: me?.rank ?? null,
        playersCount: leaderboard.length,
        averageScore: leaderboard.length ? Math.round(leaderboard.reduce((sum, p) => sum + p.score, 0) / leaderboard.length) : 0,
        leaderboard: leaderboard.map(({ userId: _id, ...p }) => p),
        distribution,
        rounds: rounds.map((round) => ({
          round: round.round,
          photoUrl: `/challenges/${date}/rounds/${round.round}/photo`,
          answer: {
            latitude: round.latitude,
            longitude: round.longitude,
            country: countryInfo(round.country_code),
            continentName: CONTINENT_NAMES[round.continent]
          },
          guesses: guesses
            .filter((g) => g.round === round.round)
            .map((g) => {
              const player = playerById.get(g.user_id)
              return {
                username: player?.username ?? '',
                displayName: player?.displayName,
                avatarUrl: player?.avatarUrl,
                isMe: g.user_id === userId,
                latitude: g.latitude,
                longitude: g.longitude,
                distanceKm: g.distance_km,
                points: g.points
              }
            })
            .sort((a, b) => a.distanceKm - b.distanceKm)
        }))
      })
    } catch (error) {
      res.status(500).json({ error: 'Impossible de charger les résultats', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Classement du mois en cours : total des points des défis terminés, nombre de défis joués.
  monthLeaderboard: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const monthPrefix = parisDate().slice(0, 7)
    try {
      const { rows } = await pool.query<{
        user_id: number
        total: string
        days: string
        username: string
        display_name: string | null
        avatar_url: string | null
        followed: boolean
      }>(
        `SELECT a.user_id, SUM(a.total_score) AS total, COUNT(*) AS days, u.username, u.display_name, u.avatar_url,
                EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $2 AND f.followed_id = a.user_id) AS followed
           FROM challenge_attempts a JOIN users u ON u.id = a.user_id
          WHERE a.completed_at IS NOT NULL AND to_char(a.challenge_date, 'YYYY-MM') = $1
          GROUP BY a.user_id, u.username, u.display_name, u.avatar_url
          ORDER BY SUM(a.total_score) DESC, COUNT(*) DESC`,
        [monthPrefix, userId]
      )
      res.json({
        month: monthPrefix,
        leaderboard: withRanks(
          rows.map((r) => ({
            username: r.username,
            displayName: r.display_name ?? undefined,
            avatarUrl: r.avatar_url ?? undefined,
            score: Number(r.total),
            days: Number(r.days),
            isMe: r.user_id === userId,
            followed: r.followed
          }))
        )
      })
    } catch (error) {
      res.status(500).json({ error: 'Impossible de charger le classement', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // ─── Admin : désactiver / réactiver le défi d'un jour (mois en cours, y compris à venir) ───
  adminGet: async (req: AuthRequest, res: Response): Promise<void> => {
    const date = String(req.params.date)
    if (!DATE_RE.test(date)) {
      res.status(400).json({ error: 'Date invalide' })
      return
    }
    const { rows } = await pool.query<ChallengeRow & { photos: string; players: string }>(
      `SELECT c.challenge_date::text AS challenge_date, c.disabled, c.disabled_message,
              (SELECT COUNT(*) FROM daily_challenge_photos p WHERE p.challenge_date = c.challenge_date) AS photos,
              (SELECT COUNT(*) FROM challenge_attempts a WHERE a.challenge_date = c.challenge_date) AS players
         FROM daily_challenges c WHERE c.challenge_date = $1`,
      [date]
    )
    const row = rows[0]
    res.json({
      date,
      exists: !!row,
      disabled: row?.disabled ?? false,
      message: row?.disabled_message ?? '',
      photosCount: Number(row?.photos ?? 0),
      playersCount: Number(row?.players ?? 0)
    })
  },

  adminUpdate: async (req: AuthRequest, res: Response): Promise<void> => {
    const date = String(req.params.date)
    if (!DATE_RE.test(date) || isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
      res.status(400).json({ error: 'Date invalide' })
      return
    }
    const disabled = req.body?.disabled === true
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 300) : ''
    await pool.query(
      `INSERT INTO daily_challenges (challenge_date, disabled, disabled_message) VALUES ($1, $2, $3)
       ON CONFLICT (challenge_date) DO UPDATE SET disabled = EXCLUDED.disabled, disabled_message = EXCLUDED.disabled_message`,
      [date, disabled, message || null]
    )
    res.json({ date, disabled, message })
  },

  // Photo d'un round, relayée depuis le stockage (URL neutre, cf. en-tête du fichier). Pas
  // d'authentification : une balise <img> ne peut pas l'envoyer, et la photo vient d'un album public.
  photo: async (req: AuthRequest, res: Response): Promise<void> => {
    const date = String(req.params.date)
    const round = Number(req.params.round)
    if (!isPlayableDate(date) || !Number.isInteger(round)) {
      res.status(404).end()
      return
    }
    try {
      const { rows } = await pool.query<{ image_url: string; removed: boolean; retire_pending: boolean }>(
        `SELECT p.image_url, p.removed, p.retire_pending FROM daily_challenge_photos p
           JOIN daily_challenges c ON c.challenge_date = p.challenge_date
          WHERE p.challenge_date = $1 AND p.round = $2 AND NOT c.disabled`,
        [date, round]
      )
      const row = rows[0]
      if (!row) {
        res.status(404).end()
        return
      }
      // Retirée par son auteur (ou retrait échu, même si la purge n'est pas encore passée).
      if (row.removed || !row.image_url || (row.retire_pending && date < parisDate())) {
        res.setHeader('Content-Type', 'image/svg+xml')
        res.setHeader('Cache-Control', 'private, max-age=3600')
        res.send(REMOVED_PHOTO_SVG)
        return
      }
      const imageUrl = row.image_url
      const upstream = await fetch(imageUrl)
      if (!upstream.ok) {
        res.status(502).end()
        return
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/webp')
      // Une heure seulement : une photo retirée par son auteur ne doit pas rester en cache un jour.
      res.setHeader('Cache-Control', 'private, max-age=3600')
      res.send(Buffer.from(await upstream.arrayBuffer()))
    } catch {
      res.status(500).end()
    }
  }
}
