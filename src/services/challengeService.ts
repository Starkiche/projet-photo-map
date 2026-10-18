import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export type ContinentCode = 'AF' | 'AS' | 'EU' | 'NA' | 'SA' | 'OC'

export const CONTINENT_NAMES: Record<ContinentCode, string> = {
  AF: 'Afrique',
  AS: 'Asie',
  EU: 'Europe',
  NA: 'Amérique du Nord',
  SA: 'Amérique du Sud',
  OC: 'Océanie'
}

// Étapes d'un round : 1 continent, 2 pays, 3 lieu précis.
export type ChallengeStep = 1 | 2 | 3

export interface ChallengeCountryRef {
  id: string
  name: string
}

// Bonne réponse d'une étape (révélée une fois l'étape jouée).
export interface ChallengeReveal {
  continent?: ContinentCode
  continentName?: string
  country?: ChallengeCountryRef | null
  latitude?: number
  longitude?: number
}

export interface ChallengeStepResult {
  step: ChallengeStep
  points: number
  answer: {
    continent?: ContinentCode | null
    continentName?: string | null
    country?: ChallengeCountryRef | null
    latitude?: number | null
    longitude?: number | null
  }
  distanceKm?: number | null
  correct: ChallengeReveal
}

export interface ChallengeRound {
  round: number
  photoUrl: string
  steps: ChallengeStepResult[]
}

export interface ChallengeAttempt {
  currentRound: number
  currentStep: ChallengeStep
  totalScore: number
  completed: boolean
}

export type ChallengeState =
  | { disabled: true; date: string; message: string | null }
  | { disabled: false; date: string; roundsCount: number; attempt: ChallengeAttempt | null; rounds: ChallengeRound[] }

export interface ChallengeAnswerResult {
  points: number
  totalScore: number
  distanceKm?: number
  correct: ChallengeReveal
  next: { round: number; step: ChallengeStep } | null
  completed: boolean
}

export type ChallengeAnswerPayload =
  | { continent: ContinentCode }
  | { countryCode: string }
  | { latitude: number; longitude: number }

export interface ChallengeMonthDay {
  date: string
  status: 'played' | 'in_progress' | 'playable' | 'future' | 'disabled'
  score: number | null
}

export interface ChallengeLeaderboardEntry {
  rank: number
  username: string
  displayName?: string
  avatarUrl?: string
  score: number
  isMe: boolean
  followed: boolean
  // Classement du mois : nombre de défis terminés.
  days?: number
}

export interface ChallengeGuess {
  username: string
  displayName?: string
  avatarUrl?: string
  isMe: boolean
  latitude: number
  longitude: number
  distanceKm: number
  points: number
}

export interface ChallengeResultsRound {
  round: number
  photoUrl: string
  answer: { latitude: number; longitude: number; country: ChallengeCountryRef | null; continentName: string }
  guesses: ChallengeGuess[]
}

export interface ChallengeResults {
  date: string
  maxScore: number
  myScore: number
  myRank: number | null
  playersCount: number
  averageScore: number
  leaderboard: ChallengeLeaderboardEntry[]
  distribution: { from: number; to: number; count: number }[]
  rounds: ChallengeResultsRound[]
}

export interface ChallengeAdminStatus {
  date: string
  exists: boolean
  disabled: boolean
  message: string
  photosCount: number
  playersCount: number
}

export const challengeService = {
  async results(date: string): Promise<ChallengeResults> {
    const { data } = await axios.get(`${API_URL}/challenges/${date}/results`)
    return data
  },

  async monthLeaderboard(): Promise<{ month: string; leaderboard: ChallengeLeaderboardEntry[] }> {
    const { data } = await axios.get(`${API_URL}/challenges/leaderboard/month`)
    return data
  },

  async adminGet(date: string): Promise<ChallengeAdminStatus> {
    const { data } = await axios.get(`${API_URL}/admin/challenges/${date}`)
    return data
  },

  async adminUpdate(date: string, disabled: boolean, message: string): Promise<void> {
    await axios.put(`${API_URL}/admin/challenges/${date}`, { disabled, message })
  },

  // Mes photos dans le défi du jour (avertissement avant suppression, ChallengePhotoNotice.vue).
  async myTodayPhotos(): Promise<{ photoDbIds: number[]; folders: string[] }> {
    const { data } = await axios.get(`${API_URL}/challenges/today/my-photos`)
    return data
  },

  async month(): Promise<{ month: string; today: string; days: ChallengeMonthDay[] }> {
    const { data } = await axios.get(`${API_URL}/challenges/month`)
    return data
  },

  async get(date: string): Promise<ChallengeState> {
    const { data } = await axios.get(`${API_URL}/challenges/${date}`)
    return data
  },

  async answer(date: string, round: number, step: ChallengeStep, payload: ChallengeAnswerPayload): Promise<ChallengeAnswerResult> {
    const { data } = await axios.post(`${API_URL}/challenges/${date}/answer`, { round, step, ...payload })
    return data
  },

  // Adresse complète de la photo d'un round (chemin renvoyé par le backend, relatif à l'API).
  photoSrc(photoUrl: string): string {
    return `${API_URL}${photoUrl}`
  }
}

// Message d'erreur lisible d'un appel au défi (axios) — `reason` pour distinguer les cas attendus.
export const challengeErrorOf = (err: unknown): { message: string; reason?: string } => {
  const data = (err as { response?: { data?: { error?: string; reason?: string } } })?.response?.data
  return { message: data?.error ?? (err instanceof Error ? err.message : 'Erreur inconnue'), reason: data?.reason }
}
