import pool from '../db.js'
import { ensureChallenge } from '../routes/challenges.js'
import { parisDate } from './challengePhotos.js'
import { pushPublicKey, sendPushToUser } from './push.js'
import { resolvePushPrefs } from './pushText.js'

// Rappel quotidien du défi : une notification sur le téléphone, chaque jour à partir de 10h (heure
// de Paris), à tous ceux qui ont activé les notifications et gardé la catégorie « Défi et badges ».
// Rien dans la cloche (une entrée par jour la remplirait pour rien).
//
// Vérifié toutes les 5 minutes et au démarrage du serveur (server.ts) : part entre 10h00 et 10h05.
// Le serveur ne dort jamais (UptimeRobot appelle /health toutes les 10 minutes). Serveur arrêté de
// 10h à REMINDER_END_HOUR : pas de rappel ce jour-là plutôt qu'un rappel le soir.

export const REMINDER_START_HOUR = 10
export const REMINDER_END_HOUR = 14
const JOB = 'daily_challenge_reminder'

// Textes tournants, un par jour : pour ne pas recevoir chaque jour la même phrase.
export const REMINDER_TEXTS = [
  'Le défi du jour vous attend 🌍 5 photos, à vous de deviner où elles ont été prises !',
  'Nouveau défi : saurez-vous situer ces 5 photos sur la carte ? 🗺️',
  "5 nouvelles photos à retrouver aujourd'hui. Prêt à grimper au classement ? 🏆",
  "Continent, pays, lieu exact… jusqu'où irez-vous aujourd'hui ? 📍",
  'Un tour du monde en 5 photos, ça vous tente ? Le défi du jour est en ligne 🌎',
]

// Texte du jour (date AAAA-MM-JJ) : le même pour tout le monde, un autre le lendemain.
export function reminderText(date: string): string {
  const day = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000)
  return REMINDER_TEXTS[((day % REMINDER_TEXTS.length) + REMINDER_TEXTS.length) % REMINDER_TEXTS.length]!
}

export const parisHour = (d = new Date()): number =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(d))

// Envoi du rappel du jour s'il est l'heure et qu'il n'est pas encore parti. Renvoie le nombre
// d'appareils atteints.
export async function runDailyChallengeReminder(now = new Date()): Promise<number> {
  if (!pushPublicKey()) return 0
  const hour = parisHour(now)
  if (hour < REMINDER_START_HOUR || hour >= REMINDER_END_HOUR) return 0
  const today = parisDate(now)
  try {
    // Réservé une seule fois par jour, même avec plusieurs vérifications simultanées.
    const { rows: claimed } = await pool.query(
      `INSERT INTO scheduled_job_runs (job, run_date) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING job`,
      [JOB, today]
    )
    if (!claimed.length) return 0
    // Pas de défi aujourd'hui (désactivé par un admin, pas assez de photos) : pas de rappel.
    const challenge = await ensureChallenge(today)
    if (!challenge || challenge.disabled) return 0

    const { rows } = await pool.query<{ id: number; push_prefs: unknown }>(
      `SELECT u.id, u.push_prefs FROM users u WHERE EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = u.id)`
    )
    const body = reminderText(today)
    let sent = 0
    for (const user of rows) {
      if (!resolvePushPrefs(user.push_prefs).challenge) continue
      sent += await sendPushToUser(user.id, { title: 'Défi du jour', body, url: '/defi', tag: 'daily-challenge' })
    }
    console.log(`[Challenges] 🔔 Rappel du défi envoyé à ${sent} appareil(s)`)
    return sent
  } catch (error) {
    console.error('[Challenges] ⚠️ Rappel du défi impossible:', error)
    return 0
  }
}
