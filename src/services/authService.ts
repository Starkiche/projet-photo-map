import axios from 'axios'

export interface AuthUser {
  id: number
  username: string
  isAdmin: boolean
  // Absent des réponses login/register/confirmEmail/resetPassword (elles ne relisent pas encore
  // la colonne) — seul /api/auth/me (authStore.restoreUser) le renseigne. `?? false` partout où
  // il est lu.
  hideTutorials?: boolean
  // « Ne pas utiliser mes photos dans le défi » (seul /api/auth/me le renseigne).
  challengeOptOut?: boolean
  // Nombre de photos en vitrine (seul /api/auth/me le renseigne), tenu à jour localement par
  // authStore.adjustFeaturedPhotoCount — sert à désactiver "Afficher sur mon profil" une fois la
  // vitrine pleine (MAX_FEATURED_PHOTOS).
  featuredPhotoCount?: number
}

interface AuthResponse {
  token: string
  user: AuthUser
}

export interface RegisterPayload {
  email: string
  firstName: string
  lastName: string
  username: string
  password: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: "Nom d'utilisateur/email ou mot de passe incorrect",
  invalid_username: "Le nom d'utilisateur doit contenir entre 3 et 10 caractères (lettres, chiffres, - ou _)",
  invalid_password: 'Le mot de passe doit contenir au moins 8 caractères et une majuscule',
  invalid_email: 'Adresse email invalide',
  invalid_name: 'Prénom et nom sont requis',
  username_taken: "Ce nom d'utilisateur est déjà pris",
  email_taken: 'Cette adresse email est déjà utilisée',
  username_taken_meanwhile: "Ce nom d'utilisateur vient d'être pris par quelqu'un d'autre, réessayez avec un autre",
  missing_fields: 'Merci de remplir tous les champs',
  registrations_disabled: 'Les inscriptions sont temporairement fermées',
  invalid_token: "Ce lien de confirmation n'est plus valide",
  expired_token: 'Ce lien de confirmation a expiré',
  not_found: 'Aucune inscription en attente trouvée pour cet email',
  cooldown: "Merci de patienter avant de redemander un email",
  identifier_not_found: "Aucun compte ne correspond à ce nom d'utilisateur ou cet email",
  no_email_on_file: "Aucune adresse email n'est associée à ce compte, contactez le support",
  invalid_reset_token: "Ce lien de réinitialisation n'est plus valide",
  expired_reset_token: 'Ce lien de réinitialisation a expiré'
}

export function translateAuthErrorReason(reason: string | undefined, fallback: string): string {
  if (reason && reason in AUTH_ERROR_MESSAGES) return AUTH_ERROR_MESSAGES[reason]!
  return fallback
}

export function extractAuthErrorReason(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined
  const response = (err as { response?: { data?: { reason?: string } } }).response
  return response?.data?.reason
}

export function extractRetryAfterSeconds(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined
  const response = (err as { response?: { data?: { retryAfterSeconds?: number } } }).response
  return response?.data?.retryAfterSeconds
}

export const authService = {
  async login(username: string, password: string): Promise<AuthResponse> {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/auth/login`, { username, password })
    return data
  },

  async register(payload: RegisterPayload): Promise<{ message: string; email: string }> {
    const { data } = await axios.post<{ message: string; email: string }>(`${API_URL}/auth/register`, payload)
    return data
  },

  async confirmEmail(token: string): Promise<AuthResponse> {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/auth/confirm-email`, { token })
    return data
  },

  async resendConfirmation(email: string): Promise<{ message: string; email: string }> {
    const { data } = await axios.post<{ message: string; email: string }>(`${API_URL}/auth/resend-confirmation`, { email })
    return data
  },

  async forgotPassword(identifier: string): Promise<{ message: string }> {
    const { data } = await axios.post<{ message: string }>(`${API_URL}/auth/forgot-password`, { identifier })
    return data
  },

  async resetPassword(token: string, newPassword: string): Promise<AuthResponse> {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/auth/reset-password`, { token, newPassword })
    return data
  },

  async checkUsername(username: string): Promise<{ available: boolean }> {
    const { data } = await axios.get<{ available: boolean }>(`${API_URL}/auth/check-username`, { params: { username } })
    return data
  },

  async getRegistrationsEnabled(): Promise<{ enabled: boolean }> {
    const { data } = await axios.get<{ enabled: boolean }>(`${API_URL}/settings/registrations-enabled`)
    return data
  },

  async me(): Promise<AuthUser> {
    const { data } = await axios.get<AuthUser>(`${API_URL}/auth/me`)
    return data
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await axios.patch(`${API_URL}/auth/password`, { currentPassword, newPassword })
  }
}
