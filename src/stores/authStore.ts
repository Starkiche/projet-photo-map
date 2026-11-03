// Type guard pour Axios error avec response
function isAxiosErrorWithResponse(err: unknown): err is { response: { data?: { error?: string; reason?: string } } } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'response' in err &&
    typeof (err as { response?: unknown }).response === 'object' &&
    (err as { response?: { data?: unknown } }).response !== null
  )
}

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import axios from 'axios'
import { authService, extractAuthErrorReason, extractRetryAfterSeconds, translateAuthErrorReason } from '@/services/authService'
import type { AuthUser, RegisterPayload } from '@/services/authService'

export type User = AuthUser

// Décodage synchrone des claims du JWT (username/isAdmin). Utilisé uniquement comme repli
// pour des décisions de navigation/affichage (redirection initiale vers /u/:username, garde
// admin) tant que le vrai profil (restoreUser -> /api/auth/me) n'a pas encore répondu.
// Sans risque : ce sont les mêmes claims que le backend fait déjà autorité sur (JWT signé),
// l'application réelle du contrôle admin reste côté serveur (middleware requireAdmin).
function decodeTokenClaims(token: string | null): { username: string | null; isAdmin: boolean } {
  if (!token) return { username: null, isAdmin: false }
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || typeof parts[1] !== 'string') return { username: null, isAdmin: false }
    const payload = JSON.parse(atob(parts[1]))
    return {
      username: typeof payload.username === 'string' ? payload.username : null,
      isAdmin: payload.isAdmin === true
    }
  } catch {
    return { username: null, isAdmin: false }
  }
}

export const useAuthStore = defineStore('authStore', () => {
  const token = ref<string | null>(localStorage.getItem('authToken'))
  const user = ref<User | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value)
  // `user` n'est peuplé qu'après le round-trip /api/auth/me : tant qu'il n'est pas prêt,
  // on retombe sur les claims du JWT (disponibles dès le chargement de la page).
  const isAdmin = computed(() => user.value?.isAdmin ?? decodeTokenClaims(token.value).isAdmin)
  const currentUsername = computed(() => user.value?.username ?? decodeTokenClaims(token.value).username)

  if (token.value) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token.value}`
  }

  // Recharge le profil réel depuis le backend au démarrage de l'app.
  //
  // Ne déconnecte QUE si le serveur rejette réellement la session : 401 (jeton absent, invalide
  // ou expiré) ou 404 (compte supprimé). Avant, n'importe quelle erreur déconnectait — or pendant
  // un démarrage à froid de Render, /api/auth/me échoue pour des raisons sans rapport avec la
  // session (réseau coupé, délai dépassé, 502/503) : un jeton parfaitement valide était effacé et
  // l'utilisateur se retrouvait déconnecté sans raison. Ces erreurs passagères sont maintenant
  // réessayées en espaçant les tentatives (le temps que le serveur démarre), sans toucher au jeton.
  const RESTORE_RETRY_DELAYS_MS = [2000, 4000, 8000, 15000, 30000]
  const restoreUser = async () => {
    for (let attempt = 0; attempt <= RESTORE_RETRY_DELAYS_MS.length; attempt++) {
      if (typeof token.value !== 'string') return
      try {
        user.value = await authService.me()
        return
      } catch (err: unknown) {
        error.value = String(err)
        const status = axios.isAxiosError(err) ? err.response?.status : undefined
        if (status === 401 || status === 404) {
          logout()
          return
        }
        const delay = RESTORE_RETRY_DELAYS_MS[attempt]
        // Toutes les tentatives épuisées : on garde la session telle quelle (jeton toujours
        // présent, claims du JWT en repli) plutôt que de déconnecter sur une simple panne.
        if (delay === undefined) return
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  const login = async (username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const { token: newToken, user: newUser } = await authService.login(username, password)

      token.value = newToken
      user.value = newUser

      localStorage.setItem('authToken', newToken)
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: unknown) {
      let errorMessage = 'La connexion a échoué'
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  // N'ouvre pas de session : tant que le lien de confirmation reçu par email n'est pas cliqué,
  // aucun compte n'existe réellement (voir confirmEmail plus bas).
  // `awaitingApproval` : demande à valider par un admin (pas encore d'email) ; sinon l'email est parti.
  const register = async (
    payload: RegisterPayload
  ): Promise<{ success: true; email: string; awaitingApproval: boolean } | { success: false; error: string }> => {
    isLoading.value = true
    error.value = null

    try {
      const { email, awaitingApproval } = await authService.register(payload)
      return { success: true, email, awaitingApproval: awaitingApproval !== false }
    } catch (err: unknown) {
      let errorMessage = "L'inscription a échoué"
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  const confirmEmail = async (token_: string): Promise<{ success: true } | { success: false; error: string }> => {
    isLoading.value = true
    error.value = null

    try {
      const { token: newToken, user: newUser } = await authService.confirmEmail(token_)

      token.value = newToken
      user.value = newUser

      localStorage.setItem('authToken', newToken)
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: unknown) {
      let errorMessage = 'La confirmation a échoué'
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  const resendConfirmation = async (
    email: string
  ): Promise<{ success: true } | { success: false; error: string; retryAfterSeconds?: number }> => {
    try {
      await authService.resendConfirmation(email)
      return { success: true }
    } catch (err: unknown) {
      let errorMessage = "Le renvoi de l'email a échoué"
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      return { success: false, error: errorMessage, retryAfterSeconds: extractRetryAfterSeconds(err) }
    }
  }

  const forgotPassword = async (
    identifier: string
  ): Promise<{ success: true } | { success: false; error: string; retryAfterSeconds?: number }> => {
    try {
      await authService.forgotPassword(identifier)
      return { success: true }
    } catch (err: unknown) {
      let errorMessage = "L'envoi de l'email a échoué"
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      return { success: false, error: errorMessage, retryAfterSeconds: extractRetryAfterSeconds(err) }
    }
  }

  const resetPassword = async (
    token_: string,
    newPassword: string
  ): Promise<{ success: true } | { success: false; error: string; reason?: string }> => {
    isLoading.value = true
    error.value = null

    try {
      const { token: newToken, user: newUser } = await authService.resetPassword(token_, newPassword)

      token.value = newToken
      user.value = newUser

      localStorage.setItem('authToken', newToken)
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: unknown) {
      let errorMessage = 'La réinitialisation a échoué'
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = translateAuthErrorReason(err.response.data?.reason, err.response.data?.error || errorMessage)
      }
      error.value = errorMessage
      return { success: false, error: errorMessage, reason: extractAuthErrorReason(err) }
    } finally {
      isLoading.value = false
    }
  }

  // Nouveau jeton pour la session en cours (ex. après un changement de mot de passe, qui coupe les
  // autres sessions).
  const setToken = (newToken: string) => {
    token.value = newToken
    localStorage.setItem('authToken', newToken)
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`
  }

  const logout = () => {
    token.value = null
    user.value = null
    localStorage.removeItem('authToken')
    delete axios.defaults.headers.common['Authorization']
  }

  const clearError = () => {
    error.value = null
  }

  // Photos en vitrine de l'utilisateur connecté (cf. AuthUser.featuredPhotoCount) : chargé par
  // /api/auth/me, puis ajusté localement à chaque mise en vitrine / retrait / suppression, ou
  // recalé sur la vraie liste quand la vitrine du profil est affichée (HomeFeaturedPhotos.vue).
  const featuredPhotoCount = computed(() => user.value?.featuredPhotoCount ?? 0)
  const setFeaturedPhotoCount = (count: number) => {
    if (user.value) user.value = { ...user.value, featuredPhotoCount: Math.max(0, count) }
  }
  const adjustFeaturedPhotoCount = (delta: number) => setFeaturedPhotoCount(featuredPhotoCount.value + delta)

  return {
    token,
    user,
    featuredPhotoCount,
    setFeaturedPhotoCount,
    adjustFeaturedPhotoCount,
    isLoading,
    error,
    isAuthenticated,
    isAdmin,
    currentUsername,
    login,
    setToken,
    register,
    confirmEmail,
    resendConfirmation,
    forgotPassword,
    resetPassword,
    logout,
    restoreUser,
    clearError
  }
})
