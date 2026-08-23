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
import { authService, translateAuthErrorReason } from '@/services/authService'
import type { AuthUser } from '@/services/authService'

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

  // Recharge le profil réel depuis le backend au démarrage de l'app
  const restoreUser = async () => {
    if (typeof token.value !== 'string') return

    try {
      user.value = await authService.me()
    } catch (err: unknown) {
      error.value = String(err)
      logout()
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

  const register = async (inviteCode: string, username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const { token: newToken, user: newUser } = await authService.register(inviteCode, username, password)

      token.value = newToken
      user.value = newUser

      localStorage.setItem('authToken', newToken)
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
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

  const logout = () => {
    token.value = null
    user.value = null
    localStorage.removeItem('authToken')
    delete axios.defaults.headers.common['Authorization']
  }

  const clearError = () => {
    error.value = null
  }

  return {
    token,
    user,
    isLoading,
    error,
    isAuthenticated,
    isAdmin,
    currentUsername,
    login,
    register,
    logout,
    restoreUser,
    clearError
  }
})
