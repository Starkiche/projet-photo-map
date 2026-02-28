// Type guard pour Axios error avec response
function isAxiosErrorWithResponse(err: unknown): err is { response: { data?: { error?: string } } } {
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

export interface User {
  id: string
  username: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const useAuthStore = defineStore('authStore', () => {
  const token = ref<string | null>(localStorage.getItem('authToken'))
  const user = ref<User | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  // Restore user from token on app start
  const restoreUser = async () => {
    if (typeof token.value === 'string') {
      // In a real app, you might want to verify the token with the backend
      // For now, we'll just parse it if it's a JWT
      try {
        const parts = token.value.split('.')
        if (parts.length !== 3 || typeof parts[1] !== 'string') throw new Error('Invalid token format')
        const payload = JSON.parse(atob(parts[1]))
        user.value = { id: payload.userId, username: 'User' }
      } catch (err: unknown) {
        error.value = String(err)
        // Token is invalid, clear it
        logout()
      }
    }
  }

  const login = async (username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const response = await axios.post(`${API_URL}/auth/login`, {
        username,
        password
      })

      const { token: newToken, user: newUser } = response.data

      token.value = newToken
      user.value = newUser

      // Save token to localStorage
      localStorage.setItem('authToken', newToken)

      // Set default auth header for axios
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: unknown) {
      let errorMessage = 'Login failed'
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = err.response.data?.error || errorMessage
      }
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  const register = async (username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const response = await axios.post(`${API_URL}/auth/register`, {
        username,
        password
      })

      const { token: newToken, user: newUser } = response.data

      token.value = newToken
      user.value = newUser

      // Save token to localStorage
      localStorage.setItem('authToken', newToken)

      // Set default auth header for axios
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: unknown) {
      let errorMessage = 'Registration failed'
      if (isAxiosErrorWithResponse(err)) {
        errorMessage = err.response.data?.error || errorMessage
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
    login,
    register,
    logout,
    restoreUser,
    clearError
  }
})
