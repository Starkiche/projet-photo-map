// Succès du Défi quotidien (badges ponctuels, distincts des paliers bronze / argent / or de
// badges.ts) : score parfait, série de 7 jours, lieu trouvé à moins de 1 km.
import pool from '../db.js'

export const CHALLENGE_MAX_SCORE = 5000
const STREAK_DAYS = 7

export type ChallengeAchievementKey = 'perfect_score' | 'streak_7' | 'under_1km'

export interface ChallengeAchievement {
  key: ChallengeAchievementKey
  label: string
  description: string
  unlocked: boolean
}

// Plus longue suite de jours de défi consécutifs terminés (dates AAAA-MM-JJ triées).
export const longestStreak = (dates: string[]) => {
  let best = 0
  let current = 0
  let previous: number | null = null
  for (const date of dates) {
    const day = Math.round(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000)
    current = previous !== null && day === previous + 1 ? current + 1 : 1
    best = Math.max(best, current)
    previous = day
  }
  return best
}

export async function getChallengeAchievements(userId: number): Promise<ChallengeAchievement[]> {
  const [perfect, near, dates] = await Promise.all([
    pool.query(
      'SELECT 1 FROM challenge_attempts WHERE user_id = $1 AND completed_at IS NOT NULL AND total_score >= $2 LIMIT 1',
      [userId, CHALLENGE_MAX_SCORE]
    ),
    pool.query(
      `SELECT 1 FROM challenge_answers a JOIN challenge_attempts t ON t.id = a.attempt_id
        WHERE t.user_id = $1 AND a.step = 3 AND a.distance_km < 1 LIMIT 1`,
      [userId]
    ),
    pool.query<{ d: string }>(
      'SELECT challenge_date::text AS d FROM challenge_attempts WHERE user_id = $1 AND completed_at IS NOT NULL ORDER BY challenge_date',
      [userId]
    )
  ])
  return [
    {
      key: 'perfect_score',
      label: 'Score parfait',
      description: `${CHALLENGE_MAX_SCORE.toLocaleString('fr-FR')} points sur un défi`,
      unlocked: perfect.rows.length > 0
    },
    {
      key: 'streak_7',
      label: 'Série de 7 jours',
      description: '7 défis consécutifs terminés',
      unlocked: longestStreak(dates.rows.map((r) => r.d)) >= STREAK_DAYS
    },
    {
      key: 'under_1km',
      label: 'À moins de 1 km',
      description: 'Un lieu trouvé à moins de 1 km',
      unlocked: near.rows.length > 0
    }
  ]
}
