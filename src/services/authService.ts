import axios from 'axios'
import { isStandalone } from '@/composables/utils/useInstallPrompt'

export interface AuthUser {
  id: number
  username: string
  isAdmin: boolean
  // « Ne pas utiliser mes photos dans le défi » (seul /api/auth/me le renseigne).
  challengeOptOut?: boolean
  // Nombre de photos en vitrine (seul /api/auth/me le renseigne), tenu à jour localement par
  // authStore.adjustFeaturedPhotoCount — sert à désactiver "Afficher sur mon profil" une fois la
  // vitrine pleine (MAX_FEATURED_PHOTOS).
  featuredPhotoCount?: number
  // Compte sans mot de passe (créé avec Google) / relié à Google (seul /api/auth/me les renseigne).
  hasPassword?: boolean
  hasGoogle?: boolean
}

// Connexion avec Google : connecté tout de suite, ou nouveau compte à finir (pseudo + CGU).
export interface GoogleSignupInfo {
  signupToken: string
  email: string
  firstName: string
  lastName: string
  suggestedUsername: string
}
export type GoogleLoginResponse = AuthResponse | ({ needsProfile: true } & GoogleSignupInfo)

interface AuthResponse {
  token: string
  user: AuthUser
}

// Demande d'inscription en attente de validation (board admin, Gestion).
export interface RegistrationRequest {
  id: number
  email: string
  firstName: string
  lastName: string
  username: string
  createdAt: string
}

export interface RegisterPayload {
  email: string
  firstName: string
  lastName: string
  username: string
  password: string
  // Case « J'accepte les CGU » : refusée par le serveur si absente (reason cgu_required).
  acceptCgu: boolean
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: "Nom d'utilisateur/email ou mot de passe incorrect",
  too_many_attempts: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
  google_account: 'Ce compte se connecte avec Google : utilisez le bouton « Continuer avec Google ».',
  invalid_google_token: 'La connexion avec Google a échoué ou a expiré. Réessayez.',
  google_not_configured: "La connexion avec Google n'est pas encore activée sur le serveur.",
  google_failed: 'La connexion avec Google a rencontré une erreur. Réessayez dans un instant.',
  invalid_username: "Le nom d'utilisateur doit contenir entre 3 et 15 caractères (lettres, chiffres, - ou _)",
  invalid_password: 'Le mot de passe doit contenir au moins 8 caractères et une majuscule',
  invalid_email: 'Adresse email invalide',
  invalid_name: 'Prénom et nom sont requis',
  username_taken: "Ce nom d'utilisateur est déjà pris",
  email_taken: 'Cette adresse email est déjà utilisée',
  username_taken_meanwhile: "Ce nom d'utilisateur vient d'être pris par quelqu'un d'autre, réessayez avec un autre",
  missing_fields: 'Merci de remplir tous les champs',
  cgu_required: "Vous devez accepter les conditions générales d'utilisation",
  awaiting_approval: "Votre demande d'inscription n'a pas encore été validée : vous recevrez un email dès qu'elle le sera",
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

  async googleLogin(credential: string): Promise<GoogleLoginResponse> {
    const { data } = await axios.post<GoogleLoginResponse>(`${API_URL}/auth/google`, { credential })
    return data
  },

  async googleRegister(
    signupToken: string,
    username: string,
    acceptCgu: boolean
  ): Promise<AuthResponse | { awaitingApproval: true; email: string }> {
    const { data } = await axios.post<AuthResponse | { awaitingApproval: true; email: string }>(`${API_URL}/auth/google/register`, {
      signupToken,
      username,
      acceptCgu
    })
    return data
  },

  async register(payload: RegisterPayload): Promise<{ message: string; email: string; awaitingApproval?: boolean }> {
    const { data } = await axios.post<{ message: string; email: string; awaitingApproval?: boolean }>(`${API_URL}/auth/register`, payload)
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

  async adminGetRegistrationsApproval(): Promise<{ required: boolean }> {
    const { data } = await axios.get<{ required: boolean }>(`${API_URL}/admin/registrations-approval`)
    return data
  },

  async adminSetRegistrationsApproval(required: boolean): Promise<void> {
    await axios.put(`${API_URL}/admin/registrations-approval`, { required })
  },

  async adminListRegistrationRequests(): Promise<RegistrationRequest[]> {
    const { data } = await axios.get<RegistrationRequest[]>(`${API_URL}/admin/registration-requests`)
    return data
  },

  async adminApproveRegistrationRequest(id: number): Promise<void> {
    await axios.post(`${API_URL}/admin/registration-requests/${id}/approve`)
  },

  async adminRejectRegistrationRequest(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/registration-requests/${id}`)
  },

  // `app=1` : ouverte depuis l'app installée (écran d'accueil), affiché dans le board admin.
  async me(): Promise<AuthUser> {
    const { data } = await axios.get<AuthUser>(`${API_URL}/auth/me`, { params: isStandalone() ? { app: 1 } : undefined })
    return data
  },

  // Renvoie le nouveau jeton de l'appareil en cours (les autres sessions sont coupées).
  async changePassword(currentPassword: string, newPassword: string): Promise<{ token?: string }> {
    const { data } = await axios.patch<{ token?: string }>(`${API_URL}/auth/password`, { currentPassword, newPassword })
    return data
  }
}
