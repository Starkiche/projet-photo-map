import axios from 'axios'

export interface AuthUser {
  id: number
  username: string
  isAdmin: boolean
}

interface AuthResponse {
  token: string
  user: AuthUser
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: "Nom d'utilisateur ou mot de passe incorrect",
  not_found: "Ce lien d'invitation est invalide",
  invalid_invite: "Ce lien d'invitation est invalide",
  invite_used: "Ce lien d'invitation a déjà été utilisé",
  invite_expired: "Ce lien d'invitation a expiré",
  invalid_username: "Le nom d'utilisateur doit contenir entre 3 et 30 caractères (lettres, chiffres, - ou _)",
  invalid_password: 'Le mot de passe doit contenir au moins 8 caractères',
  username_taken: "Ce nom d'utilisateur est déjà pris",
  missing_fields: 'Merci de remplir tous les champs'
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

export const authService = {
  async login(username: string, password: string): Promise<AuthResponse> {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/auth/login`, { username, password })
    return data
  },

  async register(inviteCode: string, username: string, password: string): Promise<AuthResponse> {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/auth/register`, { inviteCode, username, password })
    return data
  },

  async me(): Promise<AuthUser> {
    const { data } = await axios.get<AuthUser>(`${API_URL}/auth/me`)
    return data
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await axios.patch(`${API_URL}/auth/password`, { currentPassword, newPassword })
  },

  async createInvite(): Promise<{ code: string; expiresAt: string }> {
    const { data } = await axios.post<{ code: string; expiresAt: string }>(`${API_URL}/invites`)
    return data
  },

  async validateInvite(code: string): Promise<{ valid: boolean; error?: string }> {
    try {
      const { data } = await axios.get<{ valid: boolean }>(`${API_URL}/invites/${code}`)
      return data
    } catch (err: unknown) {
      return { valid: false, error: translateAuthErrorReason(extractAuthErrorReason(err), "Ce lien d'invitation n'est plus valide") }
    }
  }
}
